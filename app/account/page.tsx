import { auth } from '@clerk/nextjs/server';
import { SignOutButton } from '@clerk/nextjs';
import Link from 'next/link';
export const dynamic = 'force-dynamic';
export default async function AccountPage() {
 if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) return <main className="wrap legal"><h1>Account unavailable</h1><p>Clerk is not configured.</p><Link href="/">Return home</Link></main>;
 const { userId } = await auth();
 if (!userId) return <main className="wrap legal"><h1>Account</h1><p>Please sign in to continue.</p><Link href="/sign-in">Sign in</Link></main>;
 return <main className="wrap legal"><h1>Signed in</h1><p>Your Clerk session is active. The app is in development. Account deletion is not yet available. Use fictional test data only.</p><p><Link href="/onboarding">Set up or edit your profile</Link></p><p><Link href="/call">Find a conversation</Link></p><p><Link href="/safety">Safety and reports</Link></p><p><Link href="/api/account/profile-export" prefetch={false} download>Download your profile data (JSON)</Link></p><p>The download contains profile fields only, not a complete account data export. Save a profile first.</p><SignOutButton redirectUrl="/"><button className="button primary">Sign out</button></SignOutButton></main>;
}
