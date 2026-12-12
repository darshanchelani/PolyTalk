import {auth} from '@clerk/nextjs/server';
import Link from 'next/link';
import CallClient from '@/components/CallClient';
export const dynamic='force-dynamic';
export default async function CallPage() {
 if(!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) return <main className="wrap legal"><h1>Calling</h1><p>Configure Clerk to sign in.</p><Link href="/account">Account</Link></main>;
 const {userId}=await auth();
 if(!userId) return <main className="wrap legal"><h1>Calling</h1><p>Please sign in to find a conversation.</p><Link href="/sign-in">Sign in</Link></main>;
 return <main className="wrap legal"><h1>Find a conversation</h1><p>Match using the languages and topics in your profile.</p><CallClient/><p><Link href="/account">Account</Link> · <Link href="/safety">Safety and reports</Link></p></main>;
}
