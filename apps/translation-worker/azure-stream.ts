import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
/** Azure continuous recognition for signed 16-bit, 16 kHz mono PCM. */
export class AzureRecognitionStream {
 private readonly stream:sdk.PushAudioInputStream;
 private readonly recognizer:sdk.SpeechRecognizer;
 private closed=false;
 constructor(key:string,region:string,locale:string,onFinal:(text:string)=>void,onFailure:()=>void) {
  const config=sdk.SpeechConfig.fromSubscription(key,region);
  config.speechRecognitionLanguage=locale;
  this.stream=sdk.AudioInputStream.createPushStream(sdk.AudioStreamFormat.getWaveFormatPCM(16000,16,1));
  this.recognizer=new sdk.SpeechRecognizer(config,sdk.AudioConfig.fromStreamInput(this.stream));
  this.recognizer.recognized=(_sender,event)=>{if(!this.closed && event.result.reason===sdk.ResultReason.RecognizedSpeech && event.result.text) onFinal(event.result.text);};
  this.recognizer.canceled=()=>{if(!this.closed) onFailure();};
 }
 async start():Promise<void> {
  await new Promise<void>((resolve,reject)=>this.recognizer.startContinuousRecognitionAsync(resolve,()=>reject(new Error('Recognition could not start'))));
 }
 write(frame:Int16Array):void {
  if(this.closed) return;
  // Copy only this frame, not the backing buffer of a pooled/offset view.
  const bytes=new Uint8Array(frame.buffer,frame.byteOffset,frame.byteLength);
  this.stream.write(Uint8Array.from(bytes).buffer);
 }
 async close():Promise<void> {
  if(this.closed) return;
  this.closed=true; this.stream.close();
  try { await Promise.race([new Promise<void>(resolve=>this.recognizer.stopContinuousRecognitionAsync(resolve,()=>resolve())),new Promise<void>(resolve=>setTimeout(resolve,2000))]); }
  finally { this.recognizer.close(); }
 }
}
