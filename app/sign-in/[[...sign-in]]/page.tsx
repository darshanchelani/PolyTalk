import { SignIn } from '@clerk/nextjs';
import Link from 'next/link';
export const dynamic = 'force-dynamic';
export default function SignInPage() {
 const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
 return <main className="wrap legal"><Link href="/">← Back to PolyTalk</Link><h1>Sign in</h1><p>Accounts are in development. Calls and matching are not yet available.</p>{configured ? <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" forceRedirectUrl="/account" /> : <p>Sign-in is unavailable until Clerk is configured. You can return to the home page.</p>}</main>;
}
