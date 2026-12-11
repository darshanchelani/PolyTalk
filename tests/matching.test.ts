import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { MatchingService, type Database, type SqlClient } from '../lib/server/matching';

let db: PGlite;
let service: MatchingService;
const database: Database = { transaction: async fn => db.transaction(async tx => fn({
  async query<T extends Record<string, unknown>>(sql: string, params?: unknown[]) {
    const result = await tx.query<T>(sql, params);
    return { rows: result.rows };
  },
} as SqlClient)) };
async function user(id: string, native = 'en', partner = 'ur', topic = 'Culture', birth = '1990-01-01') {
  await db.query('INSERT INTO "User" ("id", "email") VALUES ($1, $2)', [id, `${id}@example.invalid`]);
  await db.query('INSERT INTO "Profile" ("userId", "displayName", "birthDate", "nativeLanguage", "partnerLanguage", "topics", "updatedAt") VALUES ($1, $1, $2, $3, $4, $5, CURRENT_TIMESTAMP)', [id, birth, native, partner, [topic]]);
}
beforeAll(async () => {
  db = new PGlite();
  for (const name of ['20261211000000_foundation','20261211010000_matching_lock']) {
    await db.exec(await readFile(`prisma/migrations/${name}/migration.sql`, 'utf8'));
  }
  service = new MatchingService(database);
});
afterAll(async () => { await db.close(); });
beforeEach(async () => { await db.exec('TRUNCATE "CallParticipant", "CallSession", "QueueEntry", "Block", "Profile", "User" CASCADE'); });
describe('transactional matching domain', () => {
  it('matches mutually compatible adults and makes the call discoverable to both', async () => {
    await user('a'); await user('b', 'ur', 'en');
    expect(await service.join('a')).toEqual({state:'waiting'});
    const match = await service.join('b'); expect(match.state).toBe('matched');
    expect(await service.status('a')).toEqual(match);
    await expect(service.join('a')).rejects.toMatchObject({code:'ACTIVE_CALL'});
    if(match.state !== 'matched') throw new Error('expected match');
    await expect(service.end('outsider', match.callId)).rejects.toMatchObject({code:'NOT_FOUND'});
    await service.end('a', match.callId); await service.end('a', match.callId);
    expect(await service.status('a')).toEqual({state:'idle'});
  });
  it('excludes blocks in either direction and incompatible topics', async () => {
    await user('a'); await user('b','ur','en'); await user('c','ur','en','Music');
    await service.block('b','a'); await service.join('a');
    expect(await service.join('b')).toEqual({state:'waiting'});
    expect(await service.join('c')).toEqual({state:'waiting'});
  });
  it('honours cancellation, expiration, suspension and adult self-declaration', async () => {
    await user('a'); await user('b','ur','en'); await user('minor','en','ur','Culture','2020-01-01');
    await expect(service.join('minor')).rejects.toMatchObject({code:'NOT_ELIGIBLE'});
    await service.join('a'); await service.cancel('a');
    expect(await service.join('b')).toEqual({state:'waiting'});
    await db.query('UPDATE "QueueEntry" SET "expiresAt" = CURRENT_TIMESTAMP - INTERVAL \'1 minute\'');
    expect(await service.join('a')).toEqual({state:'waiting'});
    await db.query('UPDATE "User" SET "status" = \'SUSPENDED\' WHERE "id" = \'a\'');
    await expect(service.status('a')).rejects.toMatchObject({code:'NOT_ELIGIBLE'});
  });
  it('does not assign one participant twice across simultaneous requests', async () => {
    await user('a'); await user('b','ur','en'); await user('c','ur','en');
    await Promise.all([service.join('a'),service.join('b'),service.join('c')]);
    const result = await db.query<{userId:string; n:number}>('SELECT "userId", count(*)::int AS n FROM "CallParticipant" WHERE "active" = true GROUP BY "userId" HAVING count(*) > 1');
    expect(result.rows).toEqual([]);
    const calls = await db.query<{n:number}>('SELECT count(*)::int AS n FROM "CallSession"');
    expect(calls.rows[0].n).toBe(1);
  });
});
