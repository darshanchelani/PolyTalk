import {beforeAll,beforeEach,afterAll,describe,it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {TokenVerifier} from 'livekit-server-sdk';
import {MatchingService,type Database,type SqlClient} from '../lib/server/matching';
import {CallLifecycle} from '../lib/server/call-lifecycle';
import {CallAccessService,type AccessConfig} from '../lib/server/call-access';
import {CallDispatchService} from '../lib/server/call-dispatch';
import {getInternalCallConfig} from '../lib/server/call-config';
import {privateRoom,privateIdentity,signWorkerToken} from '../lib/server/call-routing';
let pg:PGlite;let match:MatchingService;let lifecycle:CallLifecycle;let access:CallAccessService;let dispatch:CallDispatchService;let callId:string;
const db:Database={transaction:fn=>pg.transaction(tx=>fn({async query<T extends Record<string,unknown>>(sql:string,params?:unknown[]){return {rows:(await tx.query<T>(sql,params)).rows};}} as SqlClient))};
const config:AccessConfig={url:'wss://example.invalid',apiKey:'test-key',apiSecret:'test-secret-that-is-at-least-32-bytes-long',noticeVersion:'notice-v1',languages:{en:{locale:'en-US',language:'en',voice:'example-en'},ur:{locale:'ur-PK',language:'ur',voice:'example-ur'}},pairs:[['en','ur']]};
beforeAll(async()=>{pg=new PGlite();for(const name of ['20261211000000_foundation','20261211010000_matching_lock','20261211040000_call_processing_consent','20261211050000_call_dispatch']) await pg.exec(await readFile(`prisma/migrations/${name}/migration.sql`,'utf8'));match=new MatchingService(db);lifecycle=new CallLifecycle(db,config.noticeVersion);access=new CallAccessService(db,config);dispatch=new CallDispatchService(db,config);});
afterAll(async()=>{await pg.close();});
beforeEach(async()=>{
 await pg.exec('TRUNCATE "CallTokenRate", "CallDispatchJob", "CallProcessingConsent", "CallParticipant", "CallSession", "QueueEntry", "Block", "Profile", "User" CASCADE');
 for(const [person,own,partner] of [['a','en','ur'],['b','ur','en'],['other','en','ur']]) {
  await pg.query('INSERT INTO "User" ("id","email") VALUES ($1,$2)',[person,`${person}@example.invalid`]);
  await pg.query('INSERT INTO "Profile" ("userId","displayName","birthDate","nativeLanguage","partnerLanguage","topics","updatedAt") VALUES ($1,$1,\'1990-01-01\',$2,$3,ARRAY[\'Culture\'],CURRENT_TIMESTAMP)',[person,own,partner]);
 }
 await match.join('a');const result=await match.join('b');if(result.state!=='matched') throw new Error('Expected match');callId=result.callId;
});
describe('internal call access and dispatch',()=>{
 it('requires configuration but not an enable flag',()=>{
  expect(getInternalCallConfig({NODE_ENV:'test'})).toBeNull();
  expect(getInternalCallConfig({NODE_ENV:'test', LIVEKIT_URL:config.url,LIVEKIT_API_KEY:config.apiKey,LIVEKIT_API_SECRET:config.apiSecret,CALL_LANGUAGES_JSON:JSON.stringify(config.languages),CALL_ALLOWED_PAIRS_JSON:JSON.stringify(config.pairs)})).not.toBeNull();
 });
 it('requires both consents and membership and issues distinct room-bound tokens',async()=>{
  await expect(access.issue('a',callId)).rejects.toMatchObject({code:'NOT_ALLOWED'});
  await lifecycle.accept('a',callId,'notice-v1',true); await lifecycle.accept('b',callId,'notice-v1',true);
  await expect(access.issue('other',callId)).rejects.toMatchObject({code:'NOT_ALLOWED'});
  const a=await access.issue('a',callId),b=await access.issue('b',callId);
  const verify=new TokenVerifier(config.apiKey,config.apiSecret);
  const ca=await verify.verify(a.token),cb=await verify.verify(b.token);
  expect(ca.sub).toBe(privateIdentity(callId,'a'));expect(ca.video?.room).toBe(privateRoom(callId,'a'));expect(cb.video?.room).toBe(privateRoom(callId,'b'));
  expect(ca.video?.room).not.toBe(cb.video?.room);expect(ca.video?.roomAdmin).toBe(false);expect(ca.video?.canPublishData).toBe(false);
  expect((await pg.query('SELECT * FROM "CallDispatchJob"')).rows).toHaveLength(1);
  const worker=await verify.verify(await signWorkerToken(config.apiKey,config.apiSecret,callId,'a'));expect(worker.video?.room).toBe(ca.video?.room);expect(worker.sub).not.toBe(ca.sub);
 });
 it('rejects expired, blocked, suspended or unapproved pairs',async()=>{
  await lifecycle.accept('a',callId,'notice-v1',true);await lifecycle.accept('b',callId,'notice-v1',true);
  await pg.query('UPDATE "User" SET "status"=\'SUSPENDED\' WHERE "id"=\'b\''); await expect(access.issue('a',callId)).rejects.toMatchObject({code:'NOT_ALLOWED'});
  await pg.query('UPDATE "User" SET "status"=\'ACTIVE\' WHERE "id"=\'b\'');
  await expect(new CallAccessService(db,{...config,pairs:[]}).issue('a',callId)).rejects.toMatchObject({code:'UNAVAILABLE'});
  await match.block('b','a'); await expect(access.issue('a',callId)).rejects.toMatchObject({code:'NOT_ALLOWED'});
 });
 it('claims a job once and stops authorization after consent withdrawal',async()=>{
  await lifecycle.accept('a',callId,'notice-v1',true);await lifecycle.accept('b',callId,'notice-v1',true);await access.issue('a',callId);
  const job=await dispatch.claim(); expect(job).not.toBeNull();if(!job) throw new Error('Expected job');
  expect(await dispatch.claim()).toBeNull();expect(await dispatch.heartbeat(job,true)).toBe(true);
  await lifecycle.revoke('b',callId);expect(await dispatch.heartbeat(job)).toBe(false);await dispatch.finish(job,true);
  expect((await pg.query<{status:string}>('SELECT "status" FROM "CallDispatchJob"')).rows[0].status).toBe('FAILED');
 });
 it('ends stale workers without reassigning and retries room cleanup',async()=>{
  await lifecycle.accept('a',callId,'notice-v1',true);await lifecycle.accept('b',callId,'notice-v1',true);await access.issue('a',callId);
  const job=await dispatch.claim();if(!job) throw new Error('Expected job');
  await pg.query('UPDATE "CallDispatchJob" SET "heartbeatAt"=CURRENT_TIMESTAMP - INTERVAL \'30 seconds\' WHERE "id"=$1',[job.id]);
  const jobs=await dispatch.cleanupCandidates();expect(jobs[0].users.sort()).toEqual(['a','b']);
  expect(await dispatch.heartbeat(job)).toBe(false);expect(await dispatch.claim()).toBeNull();
  expect((await pg.query<{status:string}>('SELECT "status" FROM "CallSession" WHERE "id"=$1',[callId])).rows[0].status).toBe('ENDED');
  expect(await dispatch.cleanupCandidates()).toHaveLength(1);
  await dispatch.cleanupFinished(job.id);expect(await dispatch.cleanupCandidates()).toHaveLength(0);
 });
 it('expires abandoned calls before issuing a token',async()=>{
  await lifecycle.accept('a',callId,'notice-v1',true);await lifecycle.accept('b',callId,'notice-v1',true);
  await pg.query('UPDATE "CallSession" SET "createdAt"=CURRENT_TIMESTAMP - INTERVAL \'6 minutes\' WHERE "id"=$1',[callId]);
  await expect(access.issue('a',callId)).rejects.toMatchObject({code:'NOT_ALLOWED'});
  expect((await pg.query<{status:string}>('SELECT "status" FROM "CallSession" WHERE "id"=$1',[callId])).rows[0].status).toBe('ENDED');
 });
});
