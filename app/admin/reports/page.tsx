import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';
import { getDatabase } from '@/lib/server/database';
import { SafetyService, SafetyError } from '@/lib/server/safety';
import ReviewForm from '@/components/ReviewForm';
export const dynamic = 'force-dynamic';
export default async function ReportsPage() {
 if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.DATABASE_URL) return <main className="wrap legal"><h1>Review unavailable</h1><p>Review is not configured.</p><Link href="/">Return home</Link></main>;
 const {userId}=await auth();
 if (!userId) return <main className="wrap legal"><h1>Sign in required</h1><Link href="/sign-in">Sign in</Link></main>;
 let reports:Awaited<ReturnType<SafetyService['listOpen']>>;
 try { reports=await new SafetyService(getDatabase()).listOpen(userId); }
 catch(error) {
  const denied=error instanceof SafetyError && error.code==='NOT_ALLOWED';
  return <main className="wrap legal"><h1>Review unavailable</h1><p>{denied?'This account does not have access.':'Reports could not be loaded. Please try again later.'}</p><Link href="/account">Back to account</Link></main>;
 }
 return <main className="wrap legal"><Link href="/account">← Back to account</Link><h1>Report review</h1><p>Restricted to active administrators. Reports may contain sensitive information. These actions affect the local database only; real calling is not enabled.</p>{reports.length===0?<p>No open reports.</p>:<ul className="report-list">{reports.map(report=><li key={report.id}><h2>{report.category}</h2><p>Received: <time dateTime={report.createdAt.toISOString()}>{report.createdAt.toISOString().replace('T',' ').slice(0,16)} UTC</time></p><p>{report.detail || 'No additional details provided.'}</p><ReviewForm reportId={report.id}/></li>)}</ul>}</main>;
}
