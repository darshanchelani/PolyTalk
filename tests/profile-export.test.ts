import { describe, expect, it } from 'vitest';
import { buildProfileExport } from '../lib/server/profile-export';
describe('limited profile export',()=>{
 it('exports only profile fields with a clear format and timestamp',()=>{
  const profile = {displayName:'Sample',birthDate:'1990-01-01',country:null,nativeLanguage:'English',partnerLanguage:'Urdu',topics:['Culture'],privateInternalField:'must not be exported'};
  const result=buildProfileExport(profile,new Date('2026-12-11T12:00:00Z'));
  expect(result).toEqual({format:'polytalk-profile-v1',exportedAt:'2026-12-11T12:00:00.000Z',profile:{displayName:'Sample',birthDate:'1990-01-01',country:null,nativeLanguage:'English',partnerLanguage:'Urdu',topics:['Culture']}});
 });
});
