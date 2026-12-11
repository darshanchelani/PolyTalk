import { SignUp } from '@clerk/nextjs';
import Link from 'next/link';
export const dynamic = 'force-dynamic';
export default function SignUpPage() {
 const configured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
 return <main className="wrap legal"><Link href="/">← Back to PolyTalk</Link><h1>Create an account</h1><p>Accounts are in development. Calls and matching are not yet available. Use fictional test data only.</p>{configured ? <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" forceRedirectUrl="/account" /> : <p>Sign-up is unavailable until Clerk is configured. You can return to the home page.</p>}</main>;
}
