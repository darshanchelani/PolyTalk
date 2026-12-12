import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database, SqlClient } from './matching';

const id = z.string().min(1).max(128);
const reportInput = z.object({callId:z.uuid(), category:z.enum(['harassment','hate','sexual-content','underage','threat','other']), detail:z.string().trim().max(2000).optional(), block:z.boolean().default(false)});
export class SafetyError extends Error {
 constructor(public code: 'NOT_ALLOWED' | 'NOT_FOUND' | 'RATE_LIMITED') { super(code); }
}
async function lock(tx:SqlClient) {
 const row = await tx.query('SELECT "id" FROM "MatchLock" WHERE "id" = 1 FOR UPDATE');
 if (!row.rows.length) throw new Error('Matching lock missing');
}
async function requireActive(tx:SqlClient, userId:string, admin = false) {
 const r = await tx.query('SELECT "id" FROM "User" WHERE "id"=$1 AND "status"=\'ACTIVE\' AND "deletedAt" IS NULL' + (admin ? ' AND "role"=\'ADMIN\'' : ''),[userId]);
 if (!r.rows.length) throw new SafetyError('NOT_ALLOWED');
}
async function closeCall(tx:SqlClient, callId:string) {
 await tx.query('UPDATE "CallSession" SET "status"=\'ENDED\', "endedAt"=COALESCE("endedAt",CURRENT_TIMESTAMP) WHERE "id"=$1',[callId]);
 await tx.query('UPDATE "CallParticipant" SET "active"=false WHERE "callId"=$1',[callId]);
}
/** Server-only domain; actors must be derived from verified sessions, never request bodies. */
export class SafetyService {
 constructor(private readonly db:Database) {}
 async report(rawActor:string, rawInput:unknown):Promise<void> {
  const actor = id.parse(rawActor), input = reportInput.parse(rawInput);
  await this.db.transaction(async tx => {
   await lock(tx); await requireActive(tx,actor);
   const participants = await tx.query<{userId:string}>('SELECT "userId" FROM "CallParticipant" WHERE "callId"=$1',[input.callId]);
   const people = participants.rows.map(x=>x.userId);
   if (people.length !== 2 || !people.includes(actor)) throw new SafetyError('NOT_FOUND');
   const subject = people.find(x=>x !== actor);
   if (!subject) throw new SafetyError('NOT_FOUND');
   const limit = await tx.query<{count:number}>(`INSERT INTO "ReportRate" ("userId","windowStart","count") VALUES ($1,CURRENT_TIMESTAMP,1)
    ON CONFLICT ("userId") DO UPDATE SET "windowStart"=CASE WHEN "ReportRate"."windowStart" <= CURRENT_TIMESTAMP - INTERVAL '1 hour' THEN CURRENT_TIMESTAMP ELSE "ReportRate"."windowStart" END,
    "count"=CASE WHEN "ReportRate"."windowStart" <= CURRENT_TIMESTAMP - INTERVAL '1 hour' THEN 1 ELSE "ReportRate"."count"+1 END RETURNING "count"`,[actor]);
   if (limit.rows[0].count > 5) throw new SafetyError('RATE_LIMITED');
   await tx.query('INSERT INTO "Report" ("id","reporterId","subjectId","callId","category","detail") VALUES ($1,$2,$3,$4,$5,$6)',[randomUUID(),actor,subject,input.callId,input.category,input.detail || null]);
   if (input.block) {
    await tx.query('INSERT INTO "Block" ("id","blockerId","blockedId") VALUES ($1,$2,$3) ON CONFLICT ("blockerId","blockedId") DO NOTHING',[randomUUID(),actor,subject]);
    await closeCall(tx,input.callId);
   }
  });
 }
 async blockAndEnd(rawActor:string, rawCallId:string):Promise<void> {
  const actor=id.parse(rawActor), callId=z.uuid().parse(rawCallId);
  await this.db.transaction(async tx => {
   await lock(tx); await requireActive(tx,actor);
   const result=await tx.query<{userId:string}>('SELECT "userId" FROM "CallParticipant" WHERE "callId"=$1',[callId]);
   const people=result.rows.map(x=>x.userId);
   if (people.length !== 2 || !people.includes(actor)) throw new SafetyError('NOT_FOUND');
   const subject=people.find(x=>x !== actor);
   if (!subject) throw new SafetyError('NOT_FOUND');
   await tx.query('INSERT INTO "Block" ("id","blockerId","blockedId") VALUES ($1,$2,$3) ON CONFLICT ("blockerId","blockedId") DO NOTHING',[randomUUID(),actor,subject]);
   await closeCall(tx,callId);
  });
 }
 async listOwnCalls(rawActor:string) {
  const actor=id.parse(rawActor);
  return this.db.transaction(async tx => {
   await requireActive(tx,actor);
   const result=await tx.query<{id:string;status:string;createdAt:Date}>(`SELECT c."id",c."status",c."createdAt" FROM "CallSession" c
    JOIN "CallParticipant" mine ON mine."callId"=c."id" AND mine."userId"=$1
    WHERE (SELECT COUNT(*) FROM "CallParticipant" members WHERE members."callId"=c."id")=2
    ORDER BY c."createdAt" DESC, c."id" DESC LIMIT 25`,[actor]);
   return result.rows;
  });
 }
 async listOpen(rawAdmin:string) {
  const admin=id.parse(rawAdmin);
  return this.db.transaction(async tx=>{
   await lock(tx); await requireActive(tx,admin,true);
   const result=await tx.query<{id:string;category:string;detail:string|null;status:string;createdAt:Date}>('SELECT "id","category","detail","status","createdAt" FROM "Report" WHERE "status"=\'OPEN\' ORDER BY "createdAt" ASC LIMIT 100');
   return result.rows;
  });
 }
 async review(rawAdmin:string, rawReportId:string, decision:'reviewed'|'suspend'):Promise<void> {
  const admin=id.parse(rawAdmin), reportId=z.uuid().parse(rawReportId);
  if (decision !== 'reviewed' && decision !== 'suspend') throw new SafetyError('NOT_ALLOWED');
  await this.db.transaction(async tx=>{
   await lock(tx); await requireActive(tx,admin,true);
   const rows=await tx.query<{subjectId:string;status:string}>('SELECT "subjectId","status" FROM "Report" WHERE "id"=$1',[reportId]);
   const report=rows.rows[0];
   if (!report || report.status !== 'OPEN') throw new SafetyError('NOT_FOUND');
   if (decision === 'suspend') {
    if (report.subjectId === admin) throw new SafetyError('NOT_ALLOWED');
    await tx.query('UPDATE "User" SET "status"=\'SUSPENDED\' WHERE "id"=$1 AND "deletedAt" IS NULL',[report.subjectId]);
    await tx.query('DELETE FROM "QueueEntry" WHERE "userId"=$1',[report.subjectId]);
    const calls=await tx.query<{callId:string}>('SELECT "callId" FROM "CallParticipant" WHERE "userId"=$1 AND "active"=true',[report.subjectId]);
    for(const row of calls.rows) await closeCall(tx,row.callId);
   }
   await tx.query('UPDATE "Report" SET "status"=\'REVIEWED\' WHERE "id"=$1',[reportId]);
   await tx.query('INSERT INTO "AdminAction" ("id","adminId","subjectId","reportId","action") VALUES ($1,$2,$3,$4,$5)',[randomUUID(),admin,report.subjectId,reportId,decision === 'suspend'?'SUSPEND':'REVIEW']);
  });
 }
}
