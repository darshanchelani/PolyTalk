/** A direction is single-speaker and serial: no transcript or audio is logged or persisted. */
export type TranslationStatus = 'delayed' | 'failed';
export interface DirectionProviders {
 translate(text:string,signal:AbortSignal):Promise<string>;
 synthesize(text:string):Promise<Uint8Array>;
 play(audio:Uint8Array,signal:AbortSignal):Promise<void>;
 caption(text:string):Promise<void>;
 status(status:TranslationStatus):Promise<void>;
}
export class TranslationDirection {
 private queue:string[]=[];
 private busy=false;
 private readonly controller=new AbortController();
 constructor(private readonly providers:DirectionProviders, private readonly captions:boolean, private readonly maxPending=4) {}
 enqueueFinal(text:string):boolean {
  const value=text.trim();
  if(this.controller.signal.aborted || !value || value.length>5000) return false;
  if(this.queue.length >= this.maxPending) { void this.safeStatus('delayed'); return false; }
  this.queue.push(value); void this.drain(); return true;
 }
 stop():void { this.controller.abort(); this.queue=[]; }
 private async safeStatus(status:TranslationStatus) { try { if(!this.controller.signal.aborted) await this.providers.status(status); } catch { /* status delivery is best effort */ } }
 private async drain() {
  if(this.busy) return;
  this.busy=true;
  try {
   while(this.queue.length && !this.controller.signal.aborted) {
    const text=this.queue.shift()!;
    try {
     const translated=await this.providers.translate(text,this.controller.signal);
     if(this.controller.signal.aborted) break;
     if(this.captions) await this.providers.caption(translated);
     if(this.controller.signal.aborted) break;
     const audio=await this.providers.synthesize(translated);
     if(this.controller.signal.aborted) break;
     await this.providers.play(audio,this.controller.signal);
    } catch { await this.safeStatus('failed'); }
   }
  } finally { this.busy=false; }
 }
}
