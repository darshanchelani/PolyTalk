import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from './matching';

import { languageOptions, topicOptions } from '../profile-options';
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value >= '1900-01-01';
}, 'Enter a valid date of birth.');
const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  birthDate: dateString,
  country: z.string().trim().max(80),
  nativeLanguage: z.enum(languageOptions),
  partnerLanguage: z.enum(languageOptions),
  topics: z.array(z.enum(topicOptions)).min(1).max(topicOptions.length).refine(v => new Set(v).size === v.length),
  notice: z.literal(true),
});
export type ProfileInput = z.infer<typeof profileSchema>;
export function validateProfile(input: unknown, now = new Date()): ProfileInput {
  const profile = profileSchema.parse(input);
  const year = now.getUTCFullYear() - 18, month = now.getUTCMonth() + 1;
  const day = Math.min(now.getUTCDate(), new Date(Date.UTC(year, month, 0)).getUTCDate());
  const cutoff = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (profile.birthDate > cutoff) throw new Error('You must be at least 18 to use PolyTalk.');
  return profile;
}
export class ProfileError extends Error {
  constructor(public readonly code: 'INACTIVE' | 'RATE_LIMITED' | 'IDENTITY_CONFLICT') { super(code); }
}
/** The caller must derive identity and verified email from the authentication provider. */
export async function saveProfile(db: Database, identity: { userId: string; email: string }, input: unknown): Promise<void> {
  const profile = validateProfile(input);
  const userId = z.string().min(1).max(128).parse(identity.userId);
  const email = z.email().max(254).parse(identity.email).toLowerCase();
  await db.transaction(async tx => {
    // Profile eligibility changes must serialize with matching and account status changes.
    const lock = await tx.query('SELECT "id" FROM "MatchLock" WHERE "id" = 1 FOR UPDATE');
    if (!lock.rows.length) throw new Error('Matching lock missing');
    const existing = await tx.query<{status: string; deletedAt: Date | null; email: string}>('SELECT "status", "deletedAt", "email" FROM "User" WHERE "id" = $1', [userId]);
    if (existing.rows[0] && (existing.rows[0].status !== 'ACTIVE' || existing.rows[0].deletedAt)) throw new ProfileError('INACTIVE');
    // Never implicitly merge accounts or permit email-based reassignment.
    const emailOwner = await tx.query<{id: string}>('SELECT "id" FROM "User" WHERE "email" = $1', [email]);
    if (emailOwner.rows[0] && emailOwner.rows[0].id !== userId) throw new ProfileError('IDENTITY_CONFLICT');
    const rate = await tx.query<{count: number}>('INSERT INTO "ProfileWriteRate" ("userId", "windowStart", "count") VALUES ($1, CURRENT_TIMESTAMP, 1) ON CONFLICT ("userId") DO UPDATE SET "windowStart" = CASE WHEN "ProfileWriteRate"."windowStart" <= CURRENT_TIMESTAMP - INTERVAL \'10 minutes\' THEN CURRENT_TIMESTAMP ELSE "ProfileWriteRate"."windowStart" END, "count" = CASE WHEN "ProfileWriteRate"."windowStart" <= CURRENT_TIMESTAMP - INTERVAL \'10 minutes\' THEN 1 ELSE "ProfileWriteRate"."count" + 1 END RETURNING "count"', [userId]);
    if (rate.rows[0].count > 10) throw new ProfileError('RATE_LIMITED');
    await tx.query('INSERT INTO "User" ("id", "email") VALUES ($1, $2) ON CONFLICT ("id") DO UPDATE SET "email" = EXCLUDED."email"', [userId, email]);
    await tx.query('INSERT INTO "Profile" ("userId", "displayName", "birthDate", "country", "nativeLanguage", "partnerLanguage", "topics", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_TIMESTAMP) ON CONFLICT ("userId") DO UPDATE SET "displayName" = EXCLUDED."displayName", "birthDate" = EXCLUDED."birthDate", "country" = EXCLUDED."country", "nativeLanguage" = EXCLUDED."nativeLanguage", "partnerLanguage" = EXCLUDED."partnerLanguage", "topics" = EXCLUDED."topics", "updatedAt" = CURRENT_TIMESTAMP', [userId, profile.displayName, profile.birthDate, profile.country || null, profile.nativeLanguage, profile.partnerLanguage, profile.topics]);
    await tx.query('INSERT INTO "Consent" ("id", "userId", "policyVersion", "purpose", "granted") VALUES ($1, $2, $3, $4, true)', [randomUUID(), userId, 'preview-notice-1', 'preview-notice-acknowledgment']);
  });
}

export type SavedProfile = { displayName:string; birthDate:string; country:string|null; nativeLanguage:string; partnerLanguage:string; topics:string[] };
/** Caller must derive userId from a verified session. */
export async function getProfile(db: Database, userIdInput: string): Promise<SavedProfile | null> {
  const userId = z.string().min(1).max(128).parse(userIdInput);
  return db.transaction(async tx => {
    const user = await tx.query<{status:string;deletedAt:Date|null}>('SELECT "status", "deletedAt" FROM "User" WHERE "id"=$1',[userId]);
    if (user.rows[0] && (user.rows[0].status !== 'ACTIVE' || user.rows[0].deletedAt)) throw new ProfileError('INACTIVE');
    const result = await tx.query<SavedProfile>('SELECT "displayName", to_char("birthDate", \'YYYY-MM-DD\') AS "birthDate", "country", "nativeLanguage", "partnerLanguage", "topics" FROM "Profile" WHERE "userId"=$1',[userId]);
    return result.rows[0] ?? null;
  });
}
