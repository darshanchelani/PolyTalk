import { AudioFrame, AudioSource, AudioStream, LocalAudioTrack, RemoteAudioTrack, Room, RoomEvent, TrackKind, TrackPublishOptions, TrackSource, type RemoteParticipant, type RemoteTrackPublication } from '@livekit/rtc-node';
import { AzureSpeech } from '../../lib/server/providers/speech';
import { AzureTranslator } from '../../lib/server/providers/translator';
import { AzureRecognitionStream } from './azure-stream';
import { TranslationDirection } from './pipeline';
import type { WorkerConfig } from './config';

type Side = { room:Room; spec:WorkerConfig['a']; output?:AudioSource; outputTrack?:LocalAudioTrack; activeTrack?:string; recognition?:AzureRecognitionStream; reader?:ReadableStreamDefaultReader<AudioFrame> };
/** Experimental one-call worker. Each person MUST be in a different, server-authorized room. */
export class PrivateRoomWorker {
 private readonly a:Side; private readonly b:Side;
 private active=false; private closing=false; private stopPromise?:Promise<void>;
 private readonly directions:TranslationDirection[]=[];
 private readonly speech:AzureSpeech; private readonly translator:AzureTranslator;
 constructor(private readonly config:WorkerConfig,private readonly onStopped:()=>void) {
  this.a={room:new Room(),spec:config.a}; this.b={room:new Room(),spec:config.b};
  this.speech=new AzureSpeech(config.speechKey,config.speechRegion);
  this.translator=new AzureTranslator(config.translatorKey,config.translatorRegion);
 }
 async start():Promise<void> {
  this.listen(this.a,this.b); this.listen(this.b,this.a);
  try {
   await Promise.all([this.a.room.connect(this.config.url,this.a.spec.token,{autoSubscribe:false,dynacast:false}),this.b.room.connect(this.config.url,this.b.spec.token,{autoSubscribe:false,dynacast:false})]);
   if(this.closing) throw new Error('Worker stopped during connection');
   await this.waitForParticipants();
   await Promise.all([this.createOutput(this.a),this.createOutput(this.b)]);
   if(this.closing) throw new Error('Worker stopped during setup');
   this.active=true;
   for(const side of [this.a,this.b]) for(const participant of side.room.remoteParticipants.values()) for(const pub of participant.trackPublications.values()) this.select(side,pub,participant);
  } catch { await this.stop(); throw new Error('Worker could not start safely'); }
 }
 private verifyRoom(side:Side):void {
  const local=side.room.localParticipant;
  if(side.room.name!==side.spec.room || !local || local.identity===this.a.spec.user || local.identity===this.b.spec.user) throw new Error('Unexpected room or worker identity');
  for(const person of side.room.remoteParticipants.values()) if(person.identity!==side.spec.user) throw new Error('Unexpected participant');
 }
 private async waitForParticipants():Promise<void> {
  const deadline=Date.now()+45000;
  while(!this.closing && Date.now()<deadline) {
   this.verifyRoom(this.a); this.verifyRoom(this.b);
   if(this.a.room.remoteParticipants.size===1 && this.b.room.remoteParticipants.size===1) return;
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  throw new Error('Expected participants did not join');
 }
 private listen(side:Side,target:Side):void {
  side.room.on(RoomEvent.ParticipantConnected,p=>{ if(p.identity!==side.spec.user) void this.stop(); });
  side.room.on(RoomEvent.ParticipantDisconnected,()=>{ void this.stop(); });
  side.room.on(RoomEvent.Disconnected,()=>{ void this.stop(); });
  // Reconnect would need fresh authorization and track/consent verification. Fail closed for now.
  side.room.on(RoomEvent.Reconnecting,()=>{ void this.stop(); });
  side.room.on(RoomEvent.TrackPublished,(pub,p)=>{ if(this.active) this.select(side,pub,p); });
  side.room.on(RoomEvent.TrackSubscribed,(track,pub,p)=>{
   if(!this.active || p.identity!==side.spec.user || pub.source!==TrackSource.SOURCE_MICROPHONE || !(track instanceof RemoteAudioTrack) || !pub.sid || side.activeTrack) { pub.setSubscribed(false); return; }
   side.activeTrack=pub.sid; void this.consume(side,target,track);
  });
  side.room.on(RoomEvent.TrackUnsubscribed,(_track,pub)=>{if(pub.sid && pub.sid===side.activeTrack) void this.stop();});
 }
 private select(side:Side,pub:RemoteTrackPublication,p:RemoteParticipant):void {
  if(!this.active || p.identity!==side.spec.user || pub.kind!==TrackKind.KIND_AUDIO || pub.source!==TrackSource.SOURCE_MICROPHONE || side.activeTrack) return;
  pub.setSubscribed(true);
 }
 private async createOutput(side:Side):Promise<void> {
  const local=side.room.localParticipant;
  if(!local || this.closing) throw new Error('Room not available');
  const source=new AudioSource(16000,1,200);
  const track=LocalAudioTrack.createAudioTrack('polytalk-translated',source);
  side.output=source; side.outputTrack=track;
  const options=new TrackPublishOptions(); options.source=TrackSource.SOURCE_MICROPHONE;
  await local.publishTrack(track,options);
 }
 private async notify(side:Side,payload:Record<string,unknown>):Promise<void> {
  const local=side.room.localParticipant;
  if(!local || this.closing) return;
  await local.publishData(new TextEncoder().encode(JSON.stringify(payload)),{reliable:true,destination_identities:[side.spec.user],topic:'polytalk.translation'});
 }
 private async play(side:Side,bytes:Uint8Array,signal:AbortSignal):Promise<void> {
  if(!side.output || bytes.byteLength===0 || bytes.byteLength%2!==0) throw new Error('Invalid synthesized audio');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  for(let offset=0;offset<bytes.byteLength && !signal.aborted && !this.closing;offset+=640) {
   const size=Math.min(640,bytes.byteLength-offset), samples=new Int16Array(size/2);
   for(let i=0;i<samples.length;i++) samples[i]=view.getInt16(offset+i*2,true);
   await side.output.captureFrame(new AudioFrame(samples,16000,1,samples.length));
  }
 }
 private async consume(side:Side,target:Side,track:RemoteAudioTrack):Promise<void> {
  const direction=new TranslationDirection({
   translate:(text,signal)=>this.translator.translate({text,from:side.spec.language,to:target.spec.language},signal),
   synthesize:text=>this.speech.synthesizePcm16(text,target.spec.voice),
   play:(bytes,signal)=>this.play(target,bytes,signal),
   caption:text=>this.notify(target,{type:'caption',state:'final',text}),
   status:state=>this.notify(target,{type:'translation-status',state}),
  },target.spec.captions);
  this.directions.push(direction);
  const recognition=new AzureRecognitionStream(this.config.speechKey,this.config.speechRegion,side.spec.locale,text=>{direction.enqueueFinal(text);},()=>{void this.stop();});
  side.recognition=recognition;
  try {
   await recognition.start();
   if(this.closing) return;
   const reader=new AudioStream(track,{sampleRate:16000,numChannels:1,frameSizeMs:20}).getReader();
   side.reader=reader;
   while(!this.closing) {
    const {done,value}=await reader.read();
    if(done) break;
    if(value.sampleRate!==16000 || value.channels!==1) throw new Error('Unexpected audio format');
    recognition.write(value.data);
   }
   if(!this.closing) await this.stop();
  } catch {
   if(!this.closing) {
    try { await this.notify(target,{type:'translation-status',state:'failed'}); } catch { /* Do not expose provider or speech content. */ }
    await this.stop();
   }
  }
  finally { direction.stop(); await recognition.close(); }
 }
 stop():Promise<void> {
  if(this.stopPromise) return this.stopPromise;
  this.closing=true; this.active=false;
  for(const direction of this.directions) direction.stop();
  for(const side of [this.a,this.b]) side.output?.clearQueue();
  this.stopPromise=(async()=>{
   await Promise.allSettled([this.a.reader?.cancel(),this.b.reader?.cancel(),this.a.recognition?.close(),this.b.recognition?.close()]);
   await Promise.allSettled([this.a.outputTrack?.close(),this.b.outputTrack?.close()]);
   await Promise.allSettled([this.a.room.disconnect(),this.b.room.disconnect()]);
   this.onStopped();
  })();
  return this.stopPromise;
 }
}
