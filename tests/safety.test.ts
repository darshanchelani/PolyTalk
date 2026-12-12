import { beforeAll, beforeEach, afterAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { SafetyService } from '../lib/server/safety';
import { MatchingService, type Database, type SqlClient } from '../lib/server/matching';
let pg:PGlite; let safety:SafetyService; let matching:MatchingService; let callId:string;
const db:Database={transaction:fn=>pg.transaction(tx=>fn({async query<T extends Record<string,unknown>>(sql:string,params?:unknown[]) {return {rows:(await tx.query<T>(sql,params)).rows};}} as SqlClient))};
beforeAll(async()=>{pg=new PGlite();for(const name of ['20261211000000_foundation','20261211010000_matching_lock','20261211030000_report_rate']) await pg.exec(await readFile(`prisma/migrations/${name}/migration.sql`,'utf8')); safety=new SafetyService(db); matching=new MatchingService(db);});
afterAll(async()=>{await pg.close();});
beforeEach(async()=>{
 await pg.exec('TRUNCATE "ReportRate", "AdminAction", "Report", "Block", "CallParticipant", "CallSession", "QueueEntry", "Profile", "User" CASCADE');
 for(const [person,role] of [['a','USER'],['b','USER'],['admin','ADMIN'],['other','USER']]) await pg.query('INSERT INTO "User" ("id","email","role") VALUES ($1,$2,$3)',[person,`${person}@example.invalid`,role]);
 for(const [person,own,partner] of [['a','en','ur'],['b','ur','en']]) await pg.query('INSERT INTO "Profile" ("userId","displayName","birthDate","nativeLanguage","partnerLanguage","topics","updatedAt") VALUES ($1,$1,\'1990-01-01\',$2,$3,ARRAY[\'Culture\'],CURRENT_TIMESTAMP)',[person,own,partner]);
 callId=randomUUID();await pg.query('INSERT INTO "CallSession" ("id") VALUES ($1)',[callId]);for(const person of ['a','b']) await pg.query('INSERT INTO "CallParticipant" ("id","callId","userId") VALUES ($1,$2,$3)',[randomUUID(),callId,person]);
});
describe('safety domain',()=>{
 it('restricts reports to participants and moderation to active admins',async()=>{
  await expect(safety.report('other',{callId,category:'harassment'})).rejects.toMatchObject({code:'NOT_FOUND'});
  await safety.report('a',{callId,category:'harassment',detail:'Example'});
  await expect(safety.listOpen('other')).rejects.toMatchObject({code:'NOT_ALLOWED'});
  expect(await safety.listOpen('admin')).toHaveLength(1);
 });
 it('lists only the signed-in actor’s own conversations',async()=>{
  const own=await safety.listOwnCalls('a');
  expect(own).toHaveLength(1); expect(own[0].id).toBe(callId);
  expect(await safety.listOwnCalls('other')).toEqual([]);
  await pg.query(`UPDATE "User" SET "status"='SUSPENDED' WHERE "id"='a'`);
  await expect(safety.listOwnCalls('a')).rejects.toMatchObject({code:'NOT_ALLOWED'});
 });
 it('blocks and ends independently of reporting, preventing rematch both ways',async()=>{
  await safety.blockAndEnd('a',callId); await safety.blockAndEnd('a',callId);
  expect((await pg.query('SELECT * FROM "CallParticipant" WHERE "active"=true')).rows).toHaveLength(0);
  expect(await matching.join('a')).toEqual({state:'waiting'}); expect(await matching.join('b')).toEqual({state:'waiting'});
 });
 it('suspension is audited and releases queued and active state',async()=>{
  await safety.report('a',{callId,category:'threat'});
  const reports=await safety.listOpen('admin'); await safety.review('admin',reports[0].id,'suspend');
  expect((await pg.query<{status:string}>('SELECT "status" FROM "User" WHERE "id"=\'b\'')).rows[0].status).toBe('SUSPENDED');
  expect((await pg.query('SELECT * FROM "CallParticipant" WHERE "active"=true')).rows).toHaveLength(0);
  expect((await pg.query('SELECT * FROM "AdminAction" WHERE "action"=\'SUSPEND\'')).rows).toHaveLength(1);
  await expect(matching.join('b')).rejects.toMatchObject({code:'NOT_ELIGIBLE'});
  await expect(safety.review('admin',reports[0].id,'suspend')).rejects.toMatchObject({code:'NOT_FOUND'});
 });
 it('rate limits reports without blocking an immediate exit',async()=>{
  for(let i=0;i<5;i++) await safety.report('a',{callId,category:'other'});
  await expect(safety.report('a',{callId,category:'other'})).rejects.toMatchObject({code:'RATE_LIMITED'});
  await safety.blockAndEnd('a',callId);
 });
});
