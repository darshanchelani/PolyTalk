import * as sdk from 'microsoft-cognitiveservices-speech-sdk';

/** Experimental single-utterance primitives, not a streaming worker. Never enabled by the demo. */
export class AzureSpeech {
 constructor(private readonly key: string, private readonly region: string) {
  if (!key || !region) throw new Error('Azure Speech is not configured');
 }
 async recognizePcm16(audio: Uint8Array, locale: string): Promise<string> {
  if (!/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})+$/.test(locale) || audio.byteLength === 0 || audio.byteLength > 16000 * 2 * 30 || audio.byteLength % 2 !== 0) throw new Error('Invalid audio or locale');
  const config = sdk.SpeechConfig.fromSubscription(this.key, this.region); config.speechRecognitionLanguage = locale;
  const stream = sdk.AudioInputStream.createPushStream(sdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1));
  const copy = new Uint8Array(audio); stream.write(copy.buffer); stream.close();
  const recognizer = new sdk.SpeechRecognizer(config, sdk.AudioConfig.fromStreamInput(stream));
  try {
   return await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Speech recognition timed out')), 20000);
    recognizer.recognizeOnceAsync(result => { clearTimeout(timer); if (result.reason === sdk.ResultReason.RecognizedSpeech) resolve(result.text); else reject(new Error('Speech recognition did not produce a result')); }, () => { clearTimeout(timer); reject(new Error('Speech recognition failed')); });
   });
  } finally { recognizer.close(); }
 }
 async synthesizePcm16(text: string, voice: string): Promise<Uint8Array> {
  if (!text.trim() || text.length > 5000 || !/^[A-Za-z0-9-]{1,80}$/.test(voice)) throw new Error('Invalid text or voice');
  const config = sdk.SpeechConfig.fromSubscription(this.key, this.region);
  config.speechSynthesisVoiceName = voice; config.speechSynthesisOutputFormat = sdk.SpeechSynthesisOutputFormat.Raw16Khz16BitMonoPcm;
  const synthesizer = new sdk.SpeechSynthesizer(config, null);
  try {
   return await new Promise<Uint8Array>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Speech synthesis timed out')), 20000);
    synthesizer.speakTextAsync(text, result => { clearTimeout(timer); if (result.reason === sdk.ResultReason.SynthesizingAudioCompleted) resolve(new Uint8Array(result.audioData)); else reject(new Error('Speech synthesis did not produce audio')); }, () => { clearTimeout(timer); reject(new Error('Speech synthesis failed')); });
   });
  } finally { synthesizer.close(); }
 }
}
