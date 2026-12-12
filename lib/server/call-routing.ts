import { createHash } from 'node:crypto';
import { AccessToken } from 'livekit-server-sdk';
import { TrackSource } from '@livekit/protocol';
import { z } from 'zod';
const callId=z.uuid();
const personId=z.string().min(1).max(128);
export function privateRoom(call:string,user:string):string {
 callId.parse(call);personId.parse(user);
 const digest=createHash('sha256').update(call).update('\0').update(user).digest('hex').slice(0,32);
 return `pt-${call}-${digest}`;
}
export function privateIdentity(call:string,user:string):string {
 callId.parse(call);personId.parse(user);
 return `person-${createHash('sha256').update(call).update('\0').update(user).digest('hex').slice(0,32)}`;
}
/** Caller must authorize the identity and room before invoking. */
export async function signParticipantToken(key:string,secret:string,call:string,user:string):Promise<string> {
 const token=new AccessToken(key,secret,{identity:privateIdentity(call,user),ttl:120});
 token.addGrant({roomJoin:true,room:privateRoom(call,user),canPublish:true,canPublishSources:[TrackSource.MICROPHONE],canSubscribe:true,canPublishData:false,canUpdateOwnMetadata:false,roomAdmin:false,roomCreate:false,roomList:false,roomRecord:false});
 return token.toJwt();
}
export async function signWorkerToken(key:string,secret:string,call:string,user:string):Promise<string> {
 const token=new AccessToken(key,secret,{identity:`worker-${privateIdentity(call,user)}`,ttl:120});
 token.addGrant({roomJoin:true,room:privateRoom(call,user),canPublish:true,canPublishSources:[TrackSource.MICROPHONE],canSubscribe:true,canPublishData:true,canUpdateOwnMetadata:false,roomAdmin:false,roomCreate:false,roomList:false,roomRecord:false});
 return token.toJwt();
}
