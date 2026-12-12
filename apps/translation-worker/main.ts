import { dispose } from '@livekit/rtc-node';
import { parseWorkerConfig } from './config';
import { PrivateRoomWorker } from './worker';

async function main() {
 if(process.env.WORKER_MANUAL_EXPERIMENTAL!=='1' || !process.env.WORKER_JOB_JSON) throw new Error('Manual experimental worker is disabled');
 // This value contains credentials. Never log it or errors from parsing it.
 const config=parseWorkerConfig(JSON.parse(process.env.WORKER_JOB_JSON));
 let done!:()=>void;
 const stopped=new Promise<void>(resolve=>{done=resolve;});
 const worker=new PrivateRoomWorker(config,done);
 process.once('SIGINT',()=>{void worker.stop();}); process.once('SIGTERM',()=>{void worker.stop();});
 try { await worker.start(); console.log(JSON.stringify({event:'experimental_worker_started'})); await stopped; }
 finally { await worker.stop(); await dispose(); }
}
main().catch(()=>{console.error(JSON.stringify({event:'experimental_worker_failed'}));process.exitCode=1;});
