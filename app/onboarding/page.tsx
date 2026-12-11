import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';
import OnboardingForm from '@/components/OnboardingForm';
import { getDatabase } from '@/lib/server/database';
import { getProfile, ProfileError, type SavedProfile } from '@/lib/server/profile';
export const dynamic = 'force-dynamic';
export default async function OnboardingPage() {
 if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) return <main className="wrap legal"><h1>Onboarding unavailable</h1><p>Sign-in is not configured. The public site remains available.</p><Link href="/">Return home</Link></main>;
 const {userId} = await auth();
 if (!userId) return <main className="wrap legal"><h1>Sign in first</h1><p>Please sign in to set up your profile.</p><Link href="/sign-in">Sign in</Link></main>;
 if (!process.env.DATABASE_URL) return <main className="wrap legal"><h1>Profile unavailable</h1><p>Profile storage is unavailable until the local database is configured.</p><Link href="/account">Back to account</Link></main>;
 let profile:SavedProfile|null;
 try { profile = await getProfile(getDatabase(), userId); }
 catch (error) { return <main className="wrap legal"><h1>Profile unavailable</h1><p>{error instanceof ProfileError && error.code === 'INACTIVE' ? 'This account cannot be used.' : 'We could not load your profile. Please try again later.'}</p><Link href="/account">Back to account</Link></main>; }
 return <main className="wrap legal"><Link href="/account">← Back to account</Link><h1>A little about you</h1><p>PolyTalk is for adults aged 18 and over. This preview is not ready for real users; please use fictional test data. No calls or matching are available.</p><OnboardingForm profile={profile}/></main>;
}
