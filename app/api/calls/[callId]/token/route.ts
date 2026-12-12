import { auth } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import { CallAccessError, CallAccessService } from '@/lib/server/call-access';
import { getInternalCallConfig } from '@/lib/server/call-config';
import { getDatabase } from '@/lib/server/database';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function POST(request:NextRequest,{params}:{params:Promise<{callId:string}>}) {
 const config=getInternalCallConfig();
 if(!config || !process.env.DATABASE_URL || !process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) return NextResponse.json({error:'Calling is unavailable.'},{status:503,headers});
 // Tokens must not be issued on cross-origin or origin-less browser requests.
 if(request.headers.get('origin')!==request.nextUrl.origin) return NextResponse.json({error:'Request not permitted.'},{status:403,headers});
 try {
  const {userId}=await auth();if(!userId) return NextResponse.json({error:'Sign in required.'},{status:401,headers});
  const {callId}=await params;
  const result=await new CallAccessService(getDatabase(),config).issue(userId,callId);
  return NextResponse.json(result,{headers});
 } catch(error) {
  const status=error instanceof CallAccessError && error.code==='RATE_LIMITED'?429:403;
  return NextResponse.json({error:status===429?'Too many requests.':'Call access is unavailable.'},{status,headers});
 }
}
