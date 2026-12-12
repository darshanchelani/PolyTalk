import { z } from 'zod';
const room=z.string().min(1).max(128);
const participant=z.string().min(1).max(128);
const endpoint=z.object({room, token:z.string().min(1), user:participant, locale:z.string().regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})+$/), language:z.string().regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/), voice:z.string().regex(/^[A-Za-z0-9-]{1,80}$/), captions:z.boolean()});
const schema=z.object({url:z.url().refine(x=>{const u=new URL(x);return u.protocol==='wss:' && !u.username && !u.password;}), speechKey:z.string().min(1),speechRegion:z.string().min(1),translatorKey:z.string().min(1),translatorRegion:z.string(),a:endpoint,b:endpoint}).superRefine((v,ctx)=>{
 if(v.a.room===v.b.room) ctx.addIssue({code:'custom',message:'Two distinct private rooms are required'});
 if(v.a.user===v.b.user) ctx.addIssue({code:'custom',message:'Two distinct participants are required'});
});
export type WorkerConfig=z.infer<typeof schema>;
/** Manual local testing only; never log the supplied object because it contains tokens and keys. */
export function parseWorkerConfig(raw:unknown):WorkerConfig { return schema.parse(raw); }
