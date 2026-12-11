import type { SavedProfile } from './profile';
/** A limited profile-only export, not a complete account data export. */
export function buildProfileExport(profile: SavedProfile, now = new Date()) {
 return { format:'polytalk-profile-v1', exportedAt:now.toISOString(), profile:{ displayName:profile.displayName, birthDate:profile.birthDate, country:profile.country, nativeLanguage:profile.nativeLanguage, partnerLanguage:profile.partnerLanguage, topics:profile.topics } };
}
