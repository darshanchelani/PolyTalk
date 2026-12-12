import { Pool } from 'pg';
import { dispose } from '@livekit/rtc-node';
import { RoomServiceClient } from 'livekit-server-sdk';
import { getInternalCallConfig } from '../../lib/server/call-config';
import { CallDispatchService, type ClaimedCall } from '../../lib/server/call-dispatch';
import { privateIdentity, privateRoom, signWorkerToken } from '../../lib/server/call-routing';
import { postgresDatabase } from '../../lib/server/postgres';
import { parseWorkerConfig } from './config';
import { PrivateRoomWorker } from './worker';

async function main() {
 const config=getInternalCallConfig();
 if(!config || !process.env.DATABASE_URL || !process.env.AZURE_SPEECH_KEY || !process.env.AZURE_SPEECH_REGION || !process.env.AZURE_TRANSLATOR_KEY) throw new Error('Dispatcher is disabled or not configured');
 const speechKey=process.env.AZURE_SPEECH_KEY, speechRegion=process.env.AZURE_SPEECH_REGION, translatorKey=process.env.AZURE_TRANSLATOR_KEY, translatorRegion=process.env.AZURE_TRANSLATOR_REGION ?? '';
 const pool=new Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:3000,statement_timeout:3000,query_timeout:4000});
 const dispatch=new CallDispatchService(postgresDatabase(pool),config);
 const endpoint=new URL(config.url);endpoint.protocol='https:';
 const rooms=new RoomServiceClient(endpoint.origin,config.apiKey,config.apiSecret);
 let closing=false,active:PrivateRoomWorker|undefined;
 const stop=()=>{closing=true; if(active) void active.stop();};
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
 async function run(job:ClaimedCall) {
  let failed=true; let timer:ReturnType<typeof setInterval>|undefined; let checking=false; let lastAuthorization=Date.now();
  const [a,b]=job.people;
  let done!:()=>void;const stopped=new Promise<void>(resolve=>{done=resolve;});
  try {
   const workerConfig=parseWorkerConfig({url:config!.url,speechKey,speechRegion,translatorKey,translatorRegion,
    a:{room:privateRoom(job.callId,a.userId),token:await signWorkerToken(config!.apiKey,config!.apiSecret,job.callId,a.userId),user:privateIdentity(job.callId,a.userId),...config!.languages[a.nativeLanguage],captions:false},
    b:{room:privateRoom(job.callId,b.userId),token:await signWorkerToken(config!.apiKey,config!.apiSecret,job.callId,b.userId),user:privateIdentity(job.callId,b.userId),...config!.languages[b.nativeLanguage],captions:false}});
   active=new PrivateRoomWorker(workerConfig,done);
   if(closing) {await active.stop();return;}
   const worker=active;
   timer=setInterval(()=>{
    if(closing) return;
    if(Date.now()-lastAuthorization>6000) { void worker.stop(); return; }
    if(checking) return;
    checking=true;
    void dispatch.heartbeat(job).then(ok=>{if(!ok) void worker.stop(); else lastAuthorization=Date.now();}).catch(()=>{void worker.stop();}).finally(()=>{checking=false;});
   },2000);
   await worker.start();
   if(closing || !(await dispatch.heartbeat(job,true))) {await worker.stop();return;}
   await stopped; failed=false;
  } catch { /* Never log SDK errors; they may contain private text or tokens. */ }
  finally {
   if(timer) clearInterval(timer);
   await active?.stop(); active=undefined;
   // Best effort only. A crashed process or network outage still needs operational cleanup.
   const cleanup=await Promise.allSettled(job.people.map(p=>rooms.deleteRoom(privateRoom(job.callId,p.userId))));
   if(cleanup.some(x=>x.status==='rejected')) await dispatch.cleanupNeeded(job);
   else await dispatch.finish(job,failed);
  }
 }
 let sweeping=false;
 async function sweep() {
  if(sweeping) return;sweeping=true;
  try {
   for(const job of await dispatch.cleanupCandidates()) {
    try {
     const names=job.users.map(u=>privateRoom(job.callId,u));
     const existing=await rooms.listRooms(names);
     await Promise.all(existing.map(room=>rooms.deleteRoom(room.name)));
     await dispatch.cleanupFinished(job.id);
    } catch { /* Retry cleanup on the next pass. */ }
   }
  } finally {sweeping=false;}
 }
 const sweepTimer=setInterval(()=>{void sweep().catch(()=>{});},5000);
 try {
  await sweep();
  console.log(JSON.stringify({event:'internal_dispatcher_started'}));
  while(!closing) {
   const job=await dispatch.claim();
   if(job) await run(job); else await new Promise(resolve=>setTimeout(resolve,1500));
  }
 } finally { clearInterval(sweepTimer); await active?.stop(); await pool.end(); await dispose(); }
}
main().catch(()=>{console.error(JSON.stringify({event:'internal_dispatcher_stopped'}));process.exitCode=1;});
