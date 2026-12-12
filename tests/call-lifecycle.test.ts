import {beforeAll,beforeEach,afterAll,describe,it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {CallLifecycle} from '../lib/server/call-lifecycle';
import {MatchingService,type Database,type SqlClient} from '../lib/server/matching';
let pg:PGlite; let calls:CallLifecycle;let match:MatchingService;let callId:string;
const db:Database={transaction:fn=>pg.transaction(tx=>fn({async query<T extends Record<string,unknown>>(sql:string,params?:unknown[]){return {rows:(await tx.query<T>(sql,params)).rows};}} as SqlClient))};
beforeAll(async()=>{pg=new PGlite();for(const name of ['20261211000000_foundation','20261211010000_matching_lock','20261211040000_call_processing_consent']) await pg.exec(await readFile(`prisma/migrations/${name}/migration.sql`,'utf8'));calls=new CallLifecycle(db,'notice-v1');match=new MatchingService(db);});
afterAll(async()=>{await pg.close();});
beforeEach(async()=>{
 await pg.exec('TRUNCATE "CallProcessingConsent", "CallParticipant", "CallSession", "QueueEntry", "Block", "Profile", "User" CASCADE');
 for(const [person,own,partner] of [['a','en','ur'],['b','ur','en'],['other','en','ur']]) {
  await pg.query('INSERT INTO "User" ("id","email") VALUES ($1,$2)',[person,`${person}@example.invalid`]);
  await pg.query('INSERT INTO "Profile" ("userId","displayName","birthDate","nativeLanguage","partnerLanguage","topics","updatedAt") VALUES ($1,$1,\'1990-01-01\',$2,$3,ARRAY[\'Culture\'],CURRENT_TIMESTAMP)',[person,own,partner]);
 }
 await match.join('a'); const result=await match.join('b'); if(result.state!=='matched') throw new Error('Expected match'); callId=result.callId;
});
describe('pre-call lifecycle (no audio)',()=>{
 it('requires both members to explicitly accept the current notice',async()=>{
  await expect(calls.accept('other',callId,'notice-v1',true)).rejects.toMatchObject({code:'NOT_FOUND'});
  await expect(calls.accept('a',callId,'notice-v1',false)).rejects.toMatchObject({code:'NOT_ALLOWED'});
  await expect(calls.accept('a',callId,'old-notice',true)).rejects.toMatchObject({code:'NOTICE_CHANGED'});
  expect(await calls.accept('a',callId,'notice-v1',true)).toEqual({status:'PENDING'});
  expect(await calls.accept('b',callId,'notice-v1',true)).toEqual({status:'CONSENTED'});
  expect(await calls.status('a',callId)).toEqual({status:'CONSENTED',accepted:true});
  const revised=new CallLifecycle(db,'notice-v2');
  expect(await revised.status('a',callId)).toEqual({status:'PENDING',accepted:false});
 });
 it('revokes consent and releases both participants idempotently',async()=>{
  await calls.accept('a',callId,'notice-v1',true); await calls.accept('b',callId,'notice-v1',true);
  await calls.revoke('a',callId); await calls.revoke('a',callId);
  expect(await calls.status('b',callId)).toEqual({status:'ENDED',accepted:true});
  await expect(calls.accept('a',callId,'notice-v1',true)).rejects.toMatchObject({code:'ENDED'});
  expect((await pg.query('SELECT * FROM "CallParticipant" WHERE "active"=true')).rows).toHaveLength(0);
 });
 it('expires abandoned pre-call matches and permits later matching',async()=>{
  await pg.query('UPDATE "CallSession" SET "createdAt"=CURRENT_TIMESTAMP - INTERVAL \'6 minutes\' WHERE "id"=$1',[callId]);
  expect((await calls.status('a',callId)).status).toBe('ENDED');
  expect(await match.join('a')).toEqual({state:'waiting'});
  expect((await match.join('b')).state).toBe('matched');
 });
 it('rejects a newly blocked or suspended partner before consent',async()=>{
  await match.block('b','a');
  await expect(calls.accept('a',callId,'notice-v1',true)).rejects.toMatchObject({code:'NOT_ALLOWED'});
 });
});
