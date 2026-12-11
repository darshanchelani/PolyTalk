import Link from 'next/link';
import { notFound } from 'next/navigation';
const pages: Record<string, {title:string; body:string[]}> = {
 privacy: { title:'Privacy notice (draft)', body:['This is a demo. Its choices remain in the page and are not submitted to a PolyTalk server. The demo does not access your microphone.', 'Real calls are not available. A future service would need to disclose its media and AI processors, processing regions, retention, choices and deletion process before audio is sent. This draft requires legal review.']},
 terms: { title:'Terms (draft)', body:['PolyTalk is currently a simulated product preview for adults; no accounts or real calls are available.', 'Terms for a real service, including eligibility, acceptable use and contact information, must be completed and reviewed by qualified counsel before launch.']},
 guidelines: { title:'Community guidelines (draft)', body:['Treat others with respect. Do not harass, threaten, exploit or share another person’s private information. Avoid sharing sensitive personal details.', 'The demo cannot receive reports or block anyone. A future service needs a human review process; outcomes cannot be guaranteed. PolyTalk is not crisis support. In immediate danger, contact local emergency services.']}
};
export default async function Legal({params}:{params:Promise<{legal:string}>}) {const {legal}=await params; const page=pages[legal]; if(!page) notFound(); return <main className="wrap legal"><Link href="/">← Back to PolyTalk</Link><h1>{page.title}</h1>{page.body.map(p=><p key={p}>{p}</p>)}</main>}
