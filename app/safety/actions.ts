'use server';
import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDatabase } from '@/lib/server/database';
import { SafetyError, SafetyService } from '@/lib/server/safety';
export type SafetyState = {message:string};
const input = z.object({ callId:z.uuid(), action:z.enum(['report','block']), category:z.string().max(30).optional(), detail:z.string().max(2000).optional(), block:z.boolean() });
export async function safetyAction(_previous:SafetyState, data:FormData):Promise<SafetyState> {
 if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.DATABASE_URL) return {message:'Safety tools are unavailable.'};
 const raw = input.safeParse({callId:data.get('callId'),action:data.get('action'),category:data.get('category') ?? undefined,detail:data.get('detail') ?? undefined,block:data.get('block')==='on'});
 if (!raw.success) return {message:'Please check your selection and try again.'};
 try {
  const {userId}=await auth();
  if (!userId) return {message:'Please sign in again.'};
  const service=new SafetyService(getDatabase());
  if (raw.data.action==='report') {
   await service.report(userId,{callId:raw.data.callId,category:raw.data.category,detail:raw.data.detail,block:raw.data.block});
   revalidatePath('/safety');
   return {message:raw.data.block?'Report submitted and account blocked.':'Report submitted for review.'};
  }
  await service.blockAndEnd(userId,raw.data.callId);
  revalidatePath('/safety');
  return {message:'Account blocked.'};
 } catch (error) {
  if (error instanceof SafetyError && error.code==='RATE_LIMITED') return {message:'Report limit reached. You can still block separately, or try reporting later.'};
  return {message:'Could not complete that action. Check your selection and try again.'};
 }
}
