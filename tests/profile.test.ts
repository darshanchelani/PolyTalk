import { beforeAll, beforeEach, afterAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { getProfile, saveProfile, validateProfile } from '../lib/server/profile';
import type { Database, SqlClient } from '../lib/server/matching';
let pg: PGlite;
const db: Database = {transaction: fn => pg.transaction(tx => fn({async query<T extends Record<string, unknown>>(sql:string, params?:unknown[]) { return {rows:(await tx.query<T>(sql,params)).rows}; }} as SqlClient))};
const input = {displayName:'Sample', birthDate:'1990-01-01', country:'', nativeLanguage:'English', partnerLanguage:'Urdu', topics:['Culture'], notice:true};
const identity = {userId:'clerk_test_user', email:'sample@example.invalid'};
beforeAll(async () => { pg = new PGlite(); for (const name of ['20261211000000_foundation','20261211010000_matching_lock','20261211020000_profile_write_rate']) await pg.exec(await readFile(`prisma/migrations/${name}/migration.sql`,'utf8')); });
beforeEach(async () => {await pg.exec('TRUNCATE "ProfileWriteRate", "Consent", "Profile", "User" CASCADE');});
afterAll(async () => {await pg.close();});
describe('adult self-declaration and profiles', () => {
 it('rejects minors, invalid dates, and missing notice', () => {
  expect(() => validateProfile({...input,birthDate:'2009-01-01'},new Date('2026-12-11Z'))).toThrow('at least 18');
  expect(() => validateProfile({...input,birthDate:'2020-02-30'})).toThrow();
  expect(() => validateProfile({...input,notice:false})).toThrow();
  expect(validateProfile({...input,birthDate:'2008-12-11'},new Date('2026-12-11Z')).birthDate).toBe('2008-12-11');
 });
 it('saves optional country as null and records notice, not audio consent', async () => {
  await saveProfile(db, identity, input);
  const p = await pg.query<{country:string|null;displayName:string}>('SELECT "country", "displayName" FROM "Profile"');
  expect(p.rows[0]).toEqual({country:null,displayName:'Sample'});
  const c = await pg.query<{purpose:string}>('SELECT "purpose" FROM "Consent"');
  expect(c.rows[0].purpose).toBe('preview-notice-acknowledgment');
 });
 it('loads only the requested active user profile and denies suspended accounts', async () => {
  await saveProfile(db,identity,input);
  const loaded = await getProfile(db,identity.userId);
  expect(loaded?.displayName).toBe('Sample'); expect(loaded?.birthDate).toBe('1990-01-01');
  expect(await getProfile(db,'different_user')).toBeNull();
  await pg.query(`UPDATE "User" SET "status" = 'SUSPENDED' WHERE "id" = $1`,[identity.userId]);
  await expect(getProfile(db,identity.userId)).rejects.toMatchObject({code:'INACTIVE'});
 });
 it('does not revive a suspended account or merge a different identity by email', async () => {
  await saveProfile(db,identity,input);
  await expect(saveProfile(db,{...identity,userId:'other'},input)).rejects.toMatchObject({code:'IDENTITY_CONFLICT'});
  await pg.query('UPDATE "User" SET "status" = \'SUSPENDED\' WHERE "id" = $1',[identity.userId]);
  await expect(saveProfile(db,identity,input)).rejects.toMatchObject({code:'INACTIVE'});
 });
 it('rate-limits profile writes per account', async () => {
  for(let i=0;i<10;i++) await saveProfile(db,identity,input);
  await expect(saveProfile(db,identity,input)).rejects.toMatchObject({code:'RATE_LIMITED'});
 });
});
