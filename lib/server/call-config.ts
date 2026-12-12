import { z } from 'zod';
import type { AccessConfig } from './call-access';
const language=z.object({locale:z.string().regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})+$/),language:z.string().regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/),voice:z.string().regex(/^[A-Za-z0-9-]{1,80}$/)});
/** Explicit internal testing only. No pair or notice is enabled by default. */
export function getInternalCallConfig(env:NodeJS.ProcessEnv=process.env):AccessConfig | null {
 try {
  const url=z.url().parse(env.LIVEKIT_URL);const parsed=new URL(url);
  if(parsed.protocol!=='wss:' || parsed.username || parsed.password) return null;
  const apiKey=z.string().min(1).parse(env.LIVEKIT_API_KEY),apiSecret=z.string().min(1).parse(env.LIVEKIT_API_SECRET);
  const noticeVersion='audio-processing-v1';
  const languages=z.record(z.string().min(1).max(80),language).parse(JSON.parse(env.CALL_LANGUAGES_JSON ?? '{}'));
  const pairs=z.array(z.tuple([z.string().min(1),z.string().min(1)])).min(1).parse(JSON.parse(env.CALL_ALLOWED_PAIRS_JSON ?? '[]'));
  return {url,apiKey,apiSecret,noticeVersion,languages,pairs};
 } catch { return null; }
}
