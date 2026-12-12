import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database, SqlClient } from './matching';
import { expirePendingCalls } from './call-expiry';
const userIdSchema=z.string().min(1).max(128), callIdSchema=z.uuid(), versionSchema=z.string().min(1).max(80);
export class CallError extends Error {
 constructor(public readonly code:'NOT_FOUND'|'NOT_ALLOWED'|'ENDED'|'NOTICE_CHANGED') {super(code);}
}
async function lock(tx:SqlClient) {
 const result=await tx.query('SELECT "id" FROM "MatchLock" WHERE "id"=1 FOR UPDATE');
 if (result.rows.length!==1) throw new Error('Matching lock missing');
}
async function member(tx:SqlClient, actor:string, callId:string) {
 const result=await tx.query<{status:string}>('SELECT c."status" FROM "CallSession" c JOIN "CallParticipant" cp ON cp."callId"=c."id" JOIN "User" u ON u."id"=cp."userId" WHERE c."id"=$1 AND cp."userId"=$2 AND u."status"=\'ACTIVE\' AND u."deletedAt" IS NULL',[callId,actor]);
 if(!result.rows.length) throw new CallError('NOT_FOUND');
 return result.rows[0].status;
}
async function compatible(tx:SqlClient,callId:string) {
 const r=await tx.query<{count:number}>(`SELECT count(*)::int AS count FROM "CallParticipant" cp
  JOIN "User" u ON u."id"=cp."userId" JOIN "Profile" p ON p."userId"=cp."userId"
  WHERE cp."callId"=$1 AND cp."active"=true AND u."status"='ACTIVE' AND u."deletedAt" IS NULL
  AND p."birthDate" <= CURRENT_DATE - INTERVAL '18 years'`,[callId]);
 const all=await tx.query<{count:number}>(`SELECT count(*)::int AS count FROM "CallParticipant" WHERE "callId"=$1`,[callId]);
 if(r.rows[0].count!==2 || all.rows[0].count!==2) throw new CallError('NOT_ALLOWED');
 const blocked=await tx.query(`SELECT 1 FROM "CallParticipant" a JOIN "CallParticipant" b ON b."callId"=a."callId" AND b."userId"<>a."userId" JOIN "Block" x ON x."blockerId"=a."userId" AND x."blockedId"=b."userId" WHERE a."callId"=$1 LIMIT 1`,[callId]);
 if(blocked.rows.length) throw new CallError('NOT_ALLOWED');
}
/** Internal data lifecycle only. No provider notice is approved and no audio/token endpoint is enabled. */
export class CallLifecycle {
 constructor(private readonly db:Database,private readonly noticeVersion:string) { versionSchema.parse(noticeVersion); }
 async status(rawActor:string,rawCall:string):Promise<{status:string;accepted:boolean}> {
  const actor=userIdSchema.parse(rawActor), callId=callIdSchema.parse(rawCall);
  return this.db.transaction(async tx=>{
   await lock(tx); await expirePendingCalls(tx);
   let status=await member(tx,actor,callId);
   const consent=await tx.query('SELECT 1 FROM "CallProcessingConsent" WHERE "callId"=$1 AND "userId"=$2 AND "policyVersion"=$3 AND "revokedAt" IS NULL',[callId,actor,this.noticeVersion]);
   if(status==='CONSENTED') {
    const all=await tx.query<{count:number}>('SELECT count(*)::int AS count FROM "CallProcessingConsent" WHERE "callId"=$1 AND "policyVersion"=$2 AND "revokedAt" IS NULL',[callId,this.noticeVersion]);
    if(all.rows[0].count!==2) { await tx.query('UPDATE "CallSession" SET "status"=\'PENDING\' WHERE "id"=$1',[callId]); status='PENDING'; }
   }
   return {status,accepted:consent.rows.length>0};
  });
 }
 async accept(rawActor:string,rawCall:string,noticeVersion:string,explicitlyAccepted:boolean):Promise<{status:string}> {
  const actor=userIdSchema.parse(rawActor), callId=callIdSchema.parse(rawCall);
  if(noticeVersion!==this.noticeVersion) throw new CallError('NOTICE_CHANGED');
  if(explicitlyAccepted!==true) throw new CallError('NOT_ALLOWED');
  // Return an error marker rather than throw in the transaction so expiry cleanup commits.
  const result=await this.db.transaction(async tx=>{
   await lock(tx); await expirePendingCalls(tx);
   const status=await member(tx,actor,callId);
   if(status==='ENDED') return {error:'ENDED' as const};
   if(status!=='PENDING' && status!=='CONSENTED') throw new CallError('NOT_ALLOWED');
   await compatible(tx,callId);
   await tx.query(`INSERT INTO "CallProcessingConsent" ("id","callId","userId","policyVersion") VALUES ($1,$2,$3,$4)
    ON CONFLICT ("callId","userId") DO UPDATE SET "policyVersion"=EXCLUDED."policyVersion", "grantedAt"=CASE WHEN "CallProcessingConsent"."policyVersion"=EXCLUDED."policyVersion" AND "CallProcessingConsent"."revokedAt" IS NULL THEN "CallProcessingConsent"."grantedAt" ELSE CURRENT_TIMESTAMP END,"revokedAt"=NULL`,[randomUUID(),callId,actor,noticeVersion]);
   const consents=await tx.query<{count:number}>('SELECT count(*)::int AS count FROM "CallProcessingConsent" WHERE "callId"=$1 AND "policyVersion"=$2 AND "revokedAt" IS NULL',[callId,noticeVersion]);
   const next=consents.rows[0].count===2?'CONSENTED':'PENDING';
   await tx.query('UPDATE "CallSession" SET "status"=$2 WHERE "id"=$1',[callId,next]);
   return {status:next};
  });
  if('error' in result) throw new CallError('ENDED');
  return result;
 }
 async revoke(rawActor:string,rawCall:string):Promise<void> {
  const actor=userIdSchema.parse(rawActor), callId=callIdSchema.parse(rawCall);
  await this.db.transaction(async tx=>{
   await lock(tx); await member(tx,actor,callId);
   await tx.query('UPDATE "CallProcessingConsent" SET "revokedAt"=COALESCE("revokedAt",CURRENT_TIMESTAMP) WHERE "callId"=$1 AND "userId"=$2',[callId,actor]);
   await tx.query('UPDATE "CallSession" SET "status"=\'ENDED\', "endedAt"=COALESCE("endedAt",CURRENT_TIMESTAMP) WHERE "id"=$1',[callId]);
   await tx.query('UPDATE "CallParticipant" SET "active"=false WHERE "callId"=$1',[callId]);
  });
 }
}
