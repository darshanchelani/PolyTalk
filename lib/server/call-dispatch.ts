import { randomUUID } from 'node:crypto';
import type { Database } from './matching';
import { expirePendingCalls } from './call-expiry';
import { authorizedPair, isAllowedPair, type AccessConfig, type CallSide } from './call-access';
export type ClaimedCall = {id:string;claimId:string;callId:string;people:CallSide[]};
/** One claim per call; no automatic re-claim after a crash, to avoid duplicate active workers. */
export class CallDispatchService {
 constructor(private readonly db:Database,private readonly config:AccessConfig) {}
 async claim():Promise<ClaimedCall|null> {
  return this.db.transaction(async tx=>{
   const lock=await tx.query('SELECT "id" FROM "MatchLock" WHERE "id"=1 FOR UPDATE');if(!lock.rows.length) throw new Error('Matching lock missing');
   await expirePendingCalls(tx);
   await tx.query(`UPDATE "CallDispatchJob" SET "status"='FAILED',"finishedAt"=CURRENT_TIMESTAMP
    WHERE "status"='PENDING' AND EXISTS (SELECT 1 FROM "CallSession" c WHERE c."id"="CallDispatchJob"."callId" AND c."status"='ENDED')`);
   const result=await tx.query<{id:string;callId:string}>(`SELECT j."id",j."callId" FROM "CallDispatchJob" j
    JOIN "CallSession" c ON c."id"=j."callId" WHERE j."status"='PENDING' AND c."status"='CONSENTED'
    ORDER BY j."createdAt" FOR UPDATE OF j SKIP LOCKED LIMIT 1`);
   if(!result.rows.length) return null;
   const job=result.rows[0];
   // A changed policy, block or suspended participant invalidates the pending job.
   let people:CallSide[];
   try { people=await authorizedPair(tx,job.callId,this.config.noticeVersion); }
   catch { await tx.query('UPDATE "CallDispatchJob" SET "status"=\'FAILED\',"finishedAt"=CURRENT_TIMESTAMP WHERE "id"=$1',[job.id]); return null; }
   if(!this.config.languages[people[0].nativeLanguage] || !this.config.languages[people[1].nativeLanguage] || !isAllowedPair(people[0].nativeLanguage,people[1].nativeLanguage,this.config.pairs)) {
    await tx.query('UPDATE "CallDispatchJob" SET "status"=\'FAILED\',"finishedAt"=CURRENT_TIMESTAMP WHERE "id"=$1',[job.id]);return null;
   }
   const claimId=randomUUID();
   await tx.query('UPDATE "CallDispatchJob" SET "status"=\'CLAIMED\',"claimId"=$2,"heartbeatAt"=CURRENT_TIMESTAMP WHERE "id"=$1',[job.id,claimId]);
   return {...job,claimId,people};
  });
 }
 async heartbeat(job:ClaimedCall,markRunning=false):Promise<boolean> {
  return this.db.transaction(async tx=>{
   const lock=await tx.query('SELECT "id" FROM "MatchLock" WHERE "id"=1 FOR UPDATE');if(!lock.rows.length) throw new Error('Matching lock missing');
   await expirePendingCalls(tx);
   const existing=await tx.query('SELECT 1 FROM "CallDispatchJob" WHERE "id"=$1 AND "claimId"=$2 AND "status" IN (\'CLAIMED\',\'RUNNING\')',[job.id,job.claimId]);
   if(!existing.rows.length) return false;
   try { await authorizedPair(tx,job.callId,this.config.noticeVersion); } catch { return false; }
   await tx.query('UPDATE "CallDispatchJob" SET "heartbeatAt"=CURRENT_TIMESTAMP,"status"=CASE WHEN $3 THEN \'RUNNING\' ELSE "status" END WHERE "id"=$1 AND "claimId"=$2',[job.id,job.claimId,markRunning]);
   if(markRunning) await tx.query('UPDATE "CallSession" SET "status"=\'LIVE\' WHERE "id"=$1 AND "status"=\'CONSENTED\'',[job.callId]);
   return true;
  });
 }
 /** Stale claims are ended, never reassigned. Cleanup is retryable even after process restart. */
 async cleanupCandidates():Promise<{id:string;callId:string;users:string[]}[]> {
  return this.db.transaction(async tx=>{
   const lock=await tx.query('SELECT "id" FROM "MatchLock" WHERE "id"=1 FOR UPDATE');if(!lock.rows.length) throw new Error('Matching lock missing');
   const stale=await tx.query<{callId:string}>(`UPDATE "CallDispatchJob" SET "status"='CLEANUP' WHERE "status" IN ('CLAIMED','RUNNING') AND "heartbeatAt" < CURRENT_TIMESTAMP - INTERVAL '20 seconds' RETURNING "callId"`);
   for(const job of stale.rows) {
    await tx.query('UPDATE "CallSession" SET "status"=\'ENDED\',"endedAt"=COALESCE("endedAt",CURRENT_TIMESTAMP) WHERE "id"=$1',[job.callId]);
    await tx.query('UPDATE "CallParticipant" SET "active"=false WHERE "callId"=$1',[job.callId]);
   }
   const pending=await tx.query<{id:string;callId:string}>('SELECT "id","callId" FROM "CallDispatchJob" WHERE "status"=\'CLEANUP\' ORDER BY "createdAt" LIMIT 25');
   const out:{id:string;callId:string;users:string[]}[]=[];
   for(const job of pending.rows) { const users=await tx.query<{userId:string}>('SELECT "userId" FROM "CallParticipant" WHERE "callId"=$1',[job.callId]);out.push({...job,users:users.rows.map(x=>x.userId)}); }
   return out;
  });
 }
 async cleanupFinished(id:string):Promise<void> {
  await this.db.transaction(async tx=>{await tx.query('UPDATE "CallDispatchJob" SET "status"=\'FAILED\',"finishedAt"=CURRENT_TIMESTAMP WHERE "id"=$1 AND "status"=\'CLEANUP\'',[id]);});
 }
 async cleanupNeeded(job:ClaimedCall):Promise<void> {
  await this.db.transaction(async tx=>{
   const lock=await tx.query('SELECT "id" FROM "MatchLock" WHERE "id"=1 FOR UPDATE');if(!lock.rows.length) throw new Error('Matching lock missing');
   const changed=await tx.query('UPDATE "CallDispatchJob" SET "status"=\'CLEANUP\' WHERE "id"=$1 AND "claimId"=$2 AND "status" IN (\'CLAIMED\',\'RUNNING\') RETURNING "id"',[job.id,job.claimId]);
   if(changed.rows.length) {await tx.query('UPDATE "CallSession" SET "status"=\'ENDED\',"endedAt"=COALESCE("endedAt",CURRENT_TIMESTAMP) WHERE "id"=$1',[job.callId]);await tx.query('UPDATE "CallParticipant" SET "active"=false WHERE "callId"=$1',[job.callId]);}
  });
 }
 async finish(job:ClaimedCall,failed:boolean):Promise<void> {
  await this.db.transaction(async tx=>{
   const lock=await tx.query('SELECT "id" FROM "MatchLock" WHERE "id"=1 FOR UPDATE');if(!lock.rows.length) throw new Error('Matching lock missing');
   const updated=await tx.query('UPDATE "CallDispatchJob" SET "status"=$3,"finishedAt"=CURRENT_TIMESTAMP WHERE "id"=$1 AND "claimId"=$2 AND "status" IN (\'CLAIMED\',\'RUNNING\') RETURNING "id"',[job.id,job.claimId,failed?'FAILED':'COMPLETED']);
   if(!updated.rows.length) return;
   await tx.query('UPDATE "CallSession" SET "status"=\'ENDED\',"endedAt"=COALESCE("endedAt",CURRENT_TIMESTAMP) WHERE "id"=$1',[job.callId]);
   await tx.query('UPDATE "CallParticipant" SET "active"=false WHERE "callId"=$1',[job.callId]);
  });
 }
}
