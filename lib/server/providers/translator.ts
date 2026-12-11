import { z } from 'zod';

const language = z.string().regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/).max(35);
const requestSchema = z.object({ text: z.string().trim().min(1).max(5000), from: language, to: language });
const responseSchema = z.array(z.object({ translations: z.array(z.object({ text: z.string(), to: z.string() })).min(1) })).length(1);
export interface TextTranslator { translate(input: {text: string; from: string; to: string}, signal?: AbortSignal): Promise<string> }
/** Uses the Azure global endpoint. Resource-specific endpoints require a separate reviewed implementation. */
export class AzureTranslator implements TextTranslator {
 constructor(private readonly key: string, private readonly region = '', private readonly fetcher: typeof fetch = fetch) {
  if (!key) throw new Error('Azure Translator is not configured');
 }
 async translate(input: {text: string; from: string; to: string}, signal?: AbortSignal): Promise<string> {
  const data = requestSchema.parse(input);
  const url = new URL('https://api.cognitive.microsofttranslator.com/translate');
  url.searchParams.set('api-version', '3.0'); url.searchParams.set('from', data.from); url.searchParams.set('to', data.to);
  const headers: Record<string,string> = {'Content-Type':'application/json', 'Ocp-Apim-Subscription-Key':this.key};
  if (this.region) headers['Ocp-Apim-Subscription-Region'] = this.region;
  const response = await this.fetcher(url, { method: 'POST', headers, body: JSON.stringify([{Text:data.text}]), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000), redirect:'error', cache:'no-store' });
  // Do not propagate response bodies: providers may echo sensitive text.
  if (!response.ok) throw new Error(`Azure Translator request failed (${response.status})`);
  const parsed = responseSchema.safeParse(await response.json());
  if (!parsed.success || parsed.data[0].translations[0].to.toLowerCase() !== data.to.toLowerCase()) throw new Error('Azure Translator returned an invalid response');
  return parsed.data[0].translations[0].text;
 }
}
