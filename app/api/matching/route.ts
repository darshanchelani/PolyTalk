import {auth} from '@clerk/nextjs/server';
import {NextRequest,NextResponse} from 'next/server';
import {getDatabase} from '@/lib/server/database';
import {MatchingService} from '@/lib/server/matching';
import {getInternalCallConfig} from '@/lib/server/call-config';
import {isAllowedPair} from '@/lib/server/call-access';
const headers={'Cache-Control':'private, no-store'};
export async function POST(req:NextRequest) {
 if(req.headers.get('origin')!==req.nextUrl.origin) return NextResponse.json({error:'Request not permitted.'},{status:403,headers});
 const config=getInternalCallConfig();
 if(!process.env.DATABASE_URL || !process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !config || !process.env.AZURE_SPEECH_KEY || !process.env.AZURE_SPEECH_REGION || !process.env.AZURE_TRANSLATOR_KEY) return NextResponse.json({error:'Calling requires LiveKit and language configuration.'},{status:503,headers});
 try {
  const {userId}=await auth(); if(!userId) return NextResponse.json({error:'Please sign in.'},{status:401,headers});
  const body=await req.json(); const service=new MatchingService(getDatabase());
  if(body.action==='join') {
   const profile=await getDatabase().transaction(tx=>tx.query<{nativeLanguage:string;partnerLanguage:string}>('SELECT "nativeLanguage","partnerLanguage" FROM "Profile" WHERE "userId"=$1',[userId]));
   const p=profile.rows[0];
   if(!p || !config.languages[p.nativeLanguage] || !config.languages[p.partnerLanguage] || !isAllowedPair(p.nativeLanguage,p.partnerLanguage,config.pairs)) return NextResponse.json({error:'Your selected language pair is not configured for calling.'},{status:400,headers});
   return NextResponse.json(await service.join(userId),{headers});
  }
  if(body.action==='status') return NextResponse.json(await service.status(userId),{headers});
  if(body.action==='cancel') {await service.cancel(userId);return NextResponse.json({state:'idle'},{headers});}
  return NextResponse.json({error:'Invalid request.'},{status:400,headers});
 } catch {return NextResponse.json({error:'Could not update matching. Check your profile and try again.'},{status:400,headers});}
}
