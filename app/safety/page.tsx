import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';
import { getDatabase } from '@/lib/server/database';
import { SafetyService } from '@/lib/server/safety';
import SafetyForms from '@/components/SafetyForms';
export const dynamic = 'force-dynamic';
export default async function SafetyPage() {
 if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.DATABASE_URL) return <main className="wrap legal"><h1>Safety tools unavailable</h1><p>Sign-in and database configuration are required.</p><Link href="/account">Back to account</Link></main>;
 const {userId}=await auth();
 if (!userId) return <main className="wrap legal"><h1>Sign in required</h1><Link href="/sign-in">Sign in</Link></main>;
 let calls:Awaited<ReturnType<SafetyService['listOwnCalls']>>;
 try { calls=await new SafetyService(getDatabase()).listOwnCalls(userId); }
 catch { return <main className="wrap legal"><h1>Safety tools unavailable</h1><p>We could not load your conversations. Please try again later.</p><Link href="/account">Back to account</Link></main>; }
 return <main className="wrap legal"><Link href="/account">← Back to account</Link><h1>Safety and reports</h1><p>PolyTalk is not crisis support. In immediate danger, contact local emergency services. Conversations are not monitored in real time.</p><p>Real calling is not available yet. These tools can only show conversation records associated with your account; currently there may be none. The application is not ready for public use.</p>{calls.length===0?<p>No conversations to report or block.</p>:<ul className="report-list">{calls.map(call=><li key={call.id}><h2>Conversation</h2><p>Created <time dateTime={call.createdAt.toISOString()}>{call.createdAt.toISOString().replace('T',' ').slice(0,16)} UTC</time> · {call.status === 'ENDED'?'Ended':'Not ended'}</p><SafetyForms callId={call.id}/></li>)}</ul>}</main>;
}
