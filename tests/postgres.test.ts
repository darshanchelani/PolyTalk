import { describe, it, expect } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { MatchingService } from '../lib/server/matching';
import { postgresDatabase } from '../lib/server/postgres';

// Explicit opt-in only: the URL must be a disposable test database, never production.
describe.skipIf(!process.env.TEST_DATABASE_URL)('real PostgreSQL concurrency', () => {
 it('serializes three independent connections and excludes double assignment', async () => {
  const schema = `polytalk_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  let pool: Pool | undefined;
  try {
   await admin.query(`CREATE SCHEMA "${schema}"`);
   pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema}`, max: 5 });
   for (const name of ['20261211000000_foundation','20261211010000_matching_lock']) await pool.query(await readFile(`prisma/migrations/${name}/migration.sql`, 'utf8'));
   for (const [id, native, partner] of [['a','en','ur'],['b','ur','en'],['c','ur','en']]) {
    await pool.query('INSERT INTO "User" ("id", "email") VALUES ($1,$2)', [id, `${id}@example.invalid`]);
    await pool.query('INSERT INTO "Profile" ("userId", "displayName", "birthDate", "nativeLanguage", "partnerLanguage", "topics", "updatedAt") VALUES ($1,$1,\'1990-01-01\',$2,$3,ARRAY[\'Culture\'],CURRENT_TIMESTAMP)',[id,native,partner]);
   }
   const service = new MatchingService(postgresDatabase(pool));
   await Promise.all([service.join('a'),service.join('b'),service.join('c')]);
   const duplicates = await pool.query('SELECT "userId" FROM "CallParticipant" WHERE "active" = true GROUP BY "userId" HAVING COUNT(*) > 1');
   expect(duplicates.rows).toHaveLength(0);
   expect((await pool.query('SELECT * FROM "CallSession"')).rowCount).toBe(1);
  } finally {
   await pool?.end();
   await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
   await admin.end();
  }
 });
});
