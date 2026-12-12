import {auth} from '@clerk/nextjs/server';
import {NextRequest,NextResponse} from 'next/server';
import {getDatabase} from '@/lib/server/database';
import {getInternalCallConfig} from '@/lib/server/call-config';
import {CallLifecycle} from '@/lib/server/call-lifecycle';
const headers={'Cache-Control':'private, no-store'};
export async function POST(req:NextRequest,{params}:{params:Promise<{callId:string}>}) {
 if(req.headers.get('origin')!==req.nextUrl.origin) return NextResponse.json({error:'Request not permitted.'},{status:403,headers});
 const config=getInternalCallConfig();
 if(!config || !process.env.DATABASE_URL || !process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) return NextResponse.json({error:'Calling is not configured.'},{status:503,headers});
 try {
  const {userId}=await auth();if(!userId) return NextResponse.json({error:'Please sign in.'},{status:401,headers});
  const {callId}=await params;const body=await req.json();const service=new CallLifecycle(getDatabase(),config.noticeVersion);
  if(body.action==='status') return NextResponse.json({...await service.status(userId,callId),noticeVersion:config.noticeVersion},{headers});
  if(body.action==='accept') return NextResponse.json(await service.accept(userId,callId,body.noticeVersion,body.accepted),{headers});
  if(body.action==='end') {await service.revoke(userId,callId);return NextResponse.json({status:'ENDED'},{headers});}
  return NextResponse.json({error:'Invalid request.'},{status:400,headers});
 } catch {return NextResponse.json({error:'Call is unavailable or has ended.'},{status:403,headers});}
}
