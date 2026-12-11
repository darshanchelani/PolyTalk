'use client';
import { useActionState } from 'react';
import { submitProfile, type ActionState } from '@/app/onboarding/actions';
import { languageOptions, topicOptions } from '@/lib/profile-options';
import type { SavedProfile } from '@/lib/server/profile';
const initial: ActionState = {status:'idle', message:''};
export default function OnboardingForm({profile}:{profile:SavedProfile | null}) {
 const [state, action, pending] = useActionState(submitProfile, initial);
 return <form action={action} className="onboarding-form">
  <label>Display name<input name="displayName" maxLength={60} autoComplete="nickname" defaultValue={profile?.displayName ?? ''} required /></label>
  <label>Date of birth<input name="birthDate" type="date" min="1900-01-01" autoComplete="bday" defaultValue={profile?.birthDate ?? ''} required /><small>This is an adult self-declaration, not identity verification.</small></label>
  <label>Country <span>(optional)</span><input name="country" maxLength={80} autoComplete="country-name" defaultValue={profile?.country ?? ''} /></label>
  <label>Your language<select name="nativeLanguage" defaultValue={profile?.nativeLanguage ?? ''} required><option value="" disabled>Select a language</option>{languageOptions.map(x=><option key={x}>{x}</option>)}</select></label>
  <label>Preferred partner language<select name="partnerLanguage" defaultValue={profile?.partnerLanguage ?? ''} required><option value="" disabled>Select a language</option>{languageOptions.map(x=><option key={x}>{x}</option>)}</select></label>
  <fieldset><legend>Topics you enjoy</legend><p>Select at least one.</p>{topicOptions.map(x=><label className="check-label" key={x}><input type="checkbox" name="topics" value={x} defaultChecked={profile?.topics.includes(x) ?? false} />{x}</label>)}</fieldset>
  <div className="notice"><b>About future calls</b><p>Calls are not available yet. If introduced, media infrastructure and speech providers would process audio for translation. Providers, regions, retention and your choices will be explained before any audio is sent. Translation can make mistakes.</p></div>
  <label className="check-label"><input type="checkbox" name="notice" required />I have read this preview notice.</label>
  <p className="onboarding-note">Language selections are preferences, not a promise that translation is supported.</p>
  <button className="button primary" type="submit" disabled={pending}>{pending?'Saving…':'Save profile'}</button>
  <p role="status" aria-live="polite">{state.message}</p>
 </form>;
}
