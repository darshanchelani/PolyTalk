'use server';
import { auth, currentUser } from '@clerk/nextjs/server';
import { getDatabase } from '@/lib/server/database';
import { ProfileError, saveProfile } from '@/lib/server/profile';
import { ZodError } from 'zod';
export type ActionState = { status: 'idle' | 'error' | 'success'; message: string };
export async function submitProfile(_previous: ActionState, form: FormData): Promise<ActionState> {
 if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.DATABASE_URL) return { status: 'error', message: 'Onboarding is unavailable until sign-in and the database are configured.' };
 try {
  const { userId } = await auth();
  if (!userId) return { status:'error', message:'Please sign in again before saving.' };
  const user = await currentUser();
  const email = user?.emailAddresses.find(address => address.id === user.primaryEmailAddressId && address.verification?.status === 'verified')?.emailAddress;
  if (!user || user.id !== userId || !email) return { status:'error', message:'A verified primary email address is required.' };
  await saveProfile(getDatabase(), { userId, email }, { displayName:form.get('displayName'), birthDate:form.get('birthDate'), country:form.get('country'), nativeLanguage:form.get('nativeLanguage'), partnerLanguage:form.get('partnerLanguage'), topics:form.getAll('topics'), notice:form.get('notice') === 'on' });
  return { status:'success', message:'Profile saved. Real matching and calls are not available yet.' };
 } catch (error) {
  if (error instanceof ProfileError && error.code === 'RATE_LIMITED') return {status:'error',message:'Too many profile changes. Please wait a few minutes and try again.'};
  if (error instanceof ProfileError && error.code === 'INACTIVE') return {status:'error',message:'This account cannot be used. Please contact support when available.'};
  if (error instanceof ZodError) return {status:'error',message:'Please check all fields, select at least one topic and acknowledge the notice.'};
  if (error instanceof Error && error.message === 'You must be at least 18 to use PolyTalk.') return {status:'error',message:error.message};
  // Never return provider/database errors or personal data to the browser.
  return {status:'error',message:'Unable to save your profile. Please try again later.'};
 }
}
