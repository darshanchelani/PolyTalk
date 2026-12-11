'use server';
import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDatabase } from '@/lib/server/database';
import { SafetyService } from '@/lib/server/safety';
export type ReviewState = {message:string};
export async function reviewReport(_previous:ReviewState, data:FormData):Promise<ReviewState> {
 if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.DATABASE_URL) return {message:'Review is unavailable.'};
 const parsed = z.object({reportId:z.uuid(),decision:z.enum(['reviewed','suspend']),confirm:z.literal('on')}).safeParse({reportId:data.get('reportId'),decision:data.get('decision'),confirm:data.get('confirm')});
 if (!parsed.success) return {message:'Confirm that you reviewed the report and choose an action.'};
 try {
  const {userId} = await auth();
  if (!userId) return {message:'Sign in again to continue.'};
  await new SafetyService(getDatabase()).review(userId,parsed.data.reportId,parsed.data.decision);
  revalidatePath('/admin/reports');
  return {message:'Review recorded.'};
 } catch { return {message:'Could not complete review. Check access or refresh and try again.'}; }
}
