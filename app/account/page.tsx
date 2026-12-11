import { auth } from '@clerk/nextjs/server';
import { SignOutButton } from '@clerk/nextjs';
import Link from 'next/link';
export const dynamic = 'force-dynamic';
export default async function AccountPage() {
 if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) return <main className="wrap legal"><h1>Account unavailable</h1><p>Clerk is not configured.</p><Link href="/">Return to demo</Link></main>;
 const { userId } = await auth();
 if (!userId) return <main className="wrap legal"><h1>Account</h1><p>Please sign in to continue.</p><Link href="/sign-in">Sign in</Link></main>;
 return <main className="wrap legal"><h1>Signed in</h1><p>Your Clerk session is active. PolyTalk profiles, adult self-declaration, account deletion and calls are not yet implemented. Do not use this preview with real user data.</p><SignOutButton redirectUrl="/"><button className="button primary">Sign out</button></SignOutButton></main>;
}
