'use client';
import { useActionState } from 'react';
import { reviewReport } from '@/app/admin/reports/actions';
export default function ReviewForm({reportId}:{reportId:string}) {
 const [state,action,pending] = useActionState(reviewReport,{message:''});
 return <form action={action} className="review-form"><input type="hidden" name="reportId" value={reportId}/><label><input type="checkbox" name="confirm" required/> I reviewed this report.</label><div><button type="submit" name="decision" value="reviewed" disabled={pending}>Mark reviewed</button><button type="submit" name="decision" value="suspend" disabled={pending}>Suspend reported account</button></div><p role="status" aria-live="polite">{state.message}</p></form>;
}
