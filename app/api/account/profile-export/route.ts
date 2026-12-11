import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/server/database';
import { getProfile } from '@/lib/server/profile';
import { buildProfileExport } from '@/lib/server/profile-export';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff' };
export async function GET() {
 if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.DATABASE_URL) return NextResponse.json({error:'Profile export is unavailable.'},{status:503,headers});
 try {
  const {userId}=await auth();
  if (!userId) return NextResponse.json({error:'Sign in required.'},{status:401,headers});
  const profile=await getProfile(getDatabase(),userId);
  if (!profile) return NextResponse.json({error:'No profile is available.'},{status:404,headers});
  return NextResponse.json(buildProfileExport(profile),{headers:{...headers,'Content-Disposition':'attachment; filename="polytalk-profile.json"'}});
 } catch { return NextResponse.json({error:'Profile export is unavailable.'},{status:503,headers}); }
}
