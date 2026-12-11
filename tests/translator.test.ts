import {describe,it,expect,vi} from 'vitest';
import {AzureTranslator} from '../lib/server/providers/translator';
describe('Azure text translator adapter', () => {
 it('uses the official global endpoint and sends text in the body', async () => {
  const mock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify([{translations:[{text:'سلام',to:'ur'}]}]), {status:200,headers:{'Content-Type':'application/json'}}));
  const service = new AzureTranslator('test-key','test-region',mock);
  expect(await service.translate({text:'Hello',from:'en',to:'ur'})).toBe('سلام');
  const [url,options] = mock.mock.calls[0]; expect(String(url)).toBe('https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=en&to=ur');
  expect(options?.body).toBe(JSON.stringify([{Text:'Hello'}])); expect(options?.redirect).toBe('error');
 });
 it('rejects invalid input and does not expose provider error bodies', async () => {
  const mock = vi.fn<typeof fetch>().mockResolvedValue(new Response('private conversation text', {status:403}));
  const service = new AzureTranslator('test-key','',mock);
  await expect(service.translate({text:'Hello',from:'en',to:'ur'})).rejects.toThrow('Azure Translator request failed (403)');
  await expect(service.translate({text:'',from:'en',to:'ur'})).rejects.toThrow();
 });
});
