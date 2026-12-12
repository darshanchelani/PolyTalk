import { describe,it,expect,vi } from 'vitest';
import { TranslationDirection, type DirectionProviders } from '../apps/translation-worker/pipeline';
import { parseWorkerConfig } from '../apps/translation-worker/config';
const flush=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
function providers():DirectionProviders {return {translate:vi.fn(async text=>`translated:${text}`),synthesize:vi.fn(async()=>new Uint8Array([0,0])),play:vi.fn(async()=>{}),caption:vi.fn(async()=>{}),status:vi.fn(async()=>{})};}
describe('worker direction pipeline',()=>{
 it('processes finalized utterances in order and sends captions only when enabled',async()=>{
  const p=providers(),d=new TranslationDirection(p,true);d.enqueueFinal('one');d.enqueueFinal('two');await flush();
  expect(vi.mocked(p.translate).mock.calls.map(x=>x[0])).toEqual(['one','two']);
  expect(vi.mocked(p.caption).mock.calls.map(x=>x[0])).toEqual(['translated:one','translated:two']);
  expect(p.play).toHaveBeenCalledTimes(2); d.stop();
  const q=providers(),hidden=new TranslationDirection(q,false);hidden.enqueueFinal('hello');await flush();expect(q.caption).not.toHaveBeenCalled();hidden.stop();
 });
 it('drops queued work and never plays a late result after stop',async()=>{
  const p=providers();let finish!:(text:string)=>void;p.translate=vi.fn(()=>new Promise<string>(resolve=>{finish=resolve;}));
  const d=new TranslationDirection(p,true);d.enqueueFinal('first');d.enqueueFinal('second');d.stop();finish('late');await flush();
  expect(p.caption).not.toHaveBeenCalled();expect(p.synthesize).not.toHaveBeenCalled();expect(p.play).not.toHaveBeenCalled();
 });
 it('bounds backlog and reports provider errors without a fallback to original audio',async()=>{
  const p=providers();let finish!:(text:string)=>void;p.translate=vi.fn(()=>new Promise<string>(resolve=>{finish=resolve;}));
  const d=new TranslationDirection(p,false,1);expect(d.enqueueFinal('first')).toBe(true);expect(d.enqueueFinal('second')).toBe(true);expect(d.enqueueFinal('third')).toBe(false);await flush();expect(p.status).toHaveBeenCalledWith('delayed');d.stop();finish('done');
  const q=providers();q.translate=vi.fn(async()=>{throw new Error('sensitive content should never be logged')});const failed=new TranslationDirection(q,false);failed.enqueueFinal('text');await flush();expect(q.status).toHaveBeenCalledWith('failed');expect(q.play).not.toHaveBeenCalled();failed.stop();
 });
});
describe('manual worker configuration',()=>{
 const side={room:'room-a',token:'example',user:'user-a',locale:'en-US',language:'en',voice:'example-voice',captions:false};
 const base={url:'wss://example.invalid',speechKey:'example',speechRegion:'example',translatorKey:'example',translatorRegion:'',a:side,b:{...side,room:'room-b',user:'user-b'}};
 it('requires two distinct private rooms and participants',()=>{
  expect(parseWorkerConfig(base).a.room).toBe('room-a');
  expect(()=>parseWorkerConfig({...base,b:{...base.b,room:'room-a'}})).toThrow();
  expect(()=>parseWorkerConfig({...base,b:{...base.b,user:'user-a'}})).toThrow();
  expect(()=>parseWorkerConfig({...base,url:'ws://example.invalid'})).toThrow();
 });
});
