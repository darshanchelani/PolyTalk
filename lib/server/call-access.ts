import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database, SqlClient } from './matching';
import { expirePendingCalls } from './call-expiry';
import { signParticipantToken } from './call-routing';
export type LanguageConfig = Record<string,{locale:string;language:string;voice:string}>;
export class CallAccessError extends Error {constructor(public readonly code:'NOT_ALLOWED'|'UNAVAILABLE'|'RATE_LIMITED') {super(code);}}
const person=z.string().min(1).max(128),call=z.uuid();
export type CallSide={userId:string;nativeLanguage:string;partnerLanguage:string};
/** Must be called with MatchLock held. Includes both sides and current notice, never trust UI state. */
export async function authorizedPair(tx:SqlClient,callId:string,noticeVersion:string):Promise<CallSide[]> {
 const session=await tx.query<{status:string}>('SELECT "status" FROM "CallSession" WHERE "id"=$1',[callId]);
 if(!session.rows[0] || !['CONSENTED','LIVE'].includes(session.rows[0].status)) throw new CallAccessError('NOT_ALLOWED');
 const total=await tx.query<{n:number}>('SELECT count(*)::int AS n FROM "CallParticipant" WHERE "callId"=$1',[callId]);
 const people=await tx.query<CallSide>(`SELECT p."userId",p."nativeLanguage",p."partnerLanguage" FROM "CallParticipant" cp
 JOIN "User" u ON u."id"=cp."userId" JOIN "Profile" p ON p."userId"=cp."userId"
 JOIN "CallProcessingConsent" c ON c."callId"=cp."callId" AND c."userId"=cp."userId"
 WHERE cp."callId"=$1 AND cp."active"=true AND u."status"='ACTIVE' AND u."deletedAt" IS NULL
 AND p."birthDate" <= CURRENT_DATE - INTERVAL '18 years' AND c."policyVersion"=$2 AND c."revokedAt" IS NULL ORDER BY p."userId"`,[callId,noticeVersion]);
 if(total.rows[0].n!==2 || people.rows.length!==2) throw new CallAccessError('NOT_ALLOWED');
 const [a,b]=people.rows;
 if(a.nativeLanguage!==b.partnerLanguage || b.nativeLanguage!==a.partnerLanguage) throw new CallAccessError('NOT_ALLOWED');
 const blocked=await tx.query('SELECT 1 FROM "Block" WHERE ("blockerId"=$1 AND "blockedId"=$2) OR ("blockerId"=$2 AND "blockedId"=$1) LIMIT 1',[a.userId,b.userId]);
 if(blocked.rows.length) throw new CallAccessError('NOT_ALLOWED');
 return people.rows;
}
export function isAllowedPair(a:string,b:string,pairs:readonly (readonly [string,string])[]):boolean {
 return pairs.some(([x,y])=>(a===x&&b===y)||(a===y&&b===x));
}
export type AccessConfig={url:string;apiKey:string;apiSecret:string;noticeVersion:string;languages:LanguageConfig;pairs:readonly (readonly [string,string])[]};
export class CallAccessService {
 constructor(private readonly db:Database,private readonly config:AccessConfig) {}
 async issue(rawActor:string,rawCallId:string):Promise<{url:string;token:string}> {
  const actor=person.parse(rawActor),id=call.parse(rawCallId);
  const outcome=await this.db.transaction(async tx=>{
   const lock=await tx.query('SELECT "id" FROM "MatchLock" WHERE "id"=1 FOR UPDATE');if(!lock.rows.length) throw new Error('Matching lock missing');
   await expirePendingCalls(tx);
   const session=await tx.query<{status:string}>('SELECT "status" FROM "CallSession" WHERE "id"=$1',[id]);
   if(session.rows[0]?.status==='ENDED') return {error:'NOT_ALLOWED' as const};
   const people=await authorizedPair(tx,id,this.config.noticeVersion);
   if(!people.some(p=>p.userId===actor)) throw new CallAccessError('NOT_ALLOWED');
   const [a,b]=people;
   if(!this.config.languages[a.nativeLanguage] || !this.config.languages[b.nativeLanguage] || !isAllowedPair(a.nativeLanguage,b.nativeLanguage,this.config.pairs)) throw new CallAccessError('UNAVAILABLE');
   const existing=await tx.query<{status:string}>('SELECT "status" FROM "CallDispatchJob" WHERE "callId"=$1',[id]);
   if(existing.rows[0] && !['PENDING','CLAIMED','RUNNING'].includes(existing.rows[0].status)) throw new CallAccessError('UNAVAILABLE');
   const rate=await tx.query<{count:number}>(`INSERT INTO "CallTokenRate" ("userId","windowStart","count") VALUES ($1,CURRENT_TIMESTAMP,1)
    ON CONFLICT ("userId") DO UPDATE SET "windowStart"=CASE WHEN "CallTokenRate"."windowStart" <= CURRENT_TIMESTAMP - INTERVAL '1 minute' THEN CURRENT_TIMESTAMP ELSE "CallTokenRate"."windowStart" END,
    "count"=CASE WHEN "CallTokenRate"."windowStart" <= CURRENT_TIMESTAMP - INTERVAL '1 minute' THEN 1 ELSE "CallTokenRate"."count"+1 END RETURNING "count"`,[actor]);
   if(rate.rows[0].count>10) throw new CallAccessError('RATE_LIMITED');
   await tx.query('INSERT INTO "CallDispatchJob" ("id","callId") VALUES ($1,$2) ON CONFLICT ("callId") DO NOTHING',[randomUUID(),id]);
   return {url:this.config.url,token:await signParticipantToken(this.config.apiKey,this.config.apiSecret,id,actor)};
  });
  if('error' in outcome) throw new CallAccessError('NOT_ALLOWED');
  return outcome;
 }
}
