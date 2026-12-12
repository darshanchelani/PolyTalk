import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { expirePendingCalls } from './call-expiry';

/** Minimal transaction interface; use a dedicated connection per transaction. */
export interface SqlClient {
  query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
export interface Database {
  transaction<T>(fn: (client: SqlClient) => Promise<T>): Promise<T>;
}

const identity = z.string().min(1).max(128);
const callIdSchema = z.string().uuid();
export type QueueResult = { state: 'waiting' } | { state: 'matched'; callId: string };
export class MatchingError extends Error {
  constructor(public readonly code: 'NOT_ELIGIBLE' | 'ACTIVE_CALL' | 'NOT_FOUND' | 'INVALID_INPUT') { super(code); }
}
function parseIdentity(value: string): string {
  const parsed = identity.safeParse(value);
  if (!parsed.success) throw new MatchingError('INVALID_INPUT');
  return parsed.data;
}
async function lock(db: SqlClient) {
  const result = await db.query('SELECT "id" FROM "MatchLock" WHERE "id" = 1 FOR UPDATE');
  if (result.rows.length !== 1) throw new Error('Matching lock missing');
}
async function eligible(db: SqlClient, userId: string) {
  const r = await db.query('SELECT u."id" FROM "User" u JOIN "Profile" p ON p."userId" = u."id" WHERE u."id" = $1 AND u."status" = \'ACTIVE\' AND u."deletedAt" IS NULL AND p."birthDate" <= CURRENT_DATE - INTERVAL \'18 years\' AND cardinality(p."topics") > 0', [userId]);
  if (!r.rows.length) throw new MatchingError('NOT_ELIGIBLE');
}
async function activeCall(db: SqlClient, userId: string) {
  const r = await db.query<{ callId: string }>('SELECT "callId" FROM "CallParticipant" WHERE "userId" = $1 AND "active" = true', [userId]);
  return r.rows[0]?.callId;
}
/** Internal domain service only. userId must be derived from a verified session by a future caller. */
export class MatchingService {
  constructor(private readonly db: Database) {}

  async join(rawUserId: string): Promise<QueueResult> {
    const userId = parseIdentity(rawUserId);
    return this.db.transaction(async tx => {
      await lock(tx);
      await expirePendingCalls(tx);
      await eligible(tx, userId);
      if (await activeCall(tx, userId)) throw new MatchingError('ACTIVE_CALL');
      await tx.query('DELETE FROM "QueueEntry" WHERE "expiresAt" <= CURRENT_TIMESTAMP');
      await tx.query('INSERT INTO "QueueEntry" ("id", "userId", "status", "expiresAt") VALUES ($1, $2, \'WAITING\', CURRENT_TIMESTAMP + INTERVAL \'5 minutes\') ON CONFLICT ("userId") DO UPDATE SET "status" = \'WAITING\', "expiresAt" = EXCLUDED."expiresAt", "createdAt" = CURRENT_TIMESTAMP', [randomUUID(), userId]);
      const candidates = await tx.query<{ userId: string }>(`SELECT q."userId" FROM "QueueEntry" q
        JOIN "User" u ON u."id" = q."userId"
        JOIN "Profile" p ON p."userId" = q."userId"
        JOIN "Profile" me ON me."userId" = $1
        WHERE q."userId" <> $1 AND q."status" = 'WAITING' AND q."expiresAt" > CURRENT_TIMESTAMP
          AND u."status" = 'ACTIVE' AND u."deletedAt" IS NULL AND p."birthDate" <= CURRENT_DATE - INTERVAL '18 years'
          AND me."nativeLanguage" = p."partnerLanguage" AND me."partnerLanguage" = p."nativeLanguage"
          AND me."topics" && p."topics"
          AND NOT EXISTS (SELECT 1 FROM "CallParticipant" cp WHERE cp."userId" = q."userId" AND cp."active" = true)
          AND NOT EXISTS (SELECT 1 FROM "Block" b WHERE (b."blockerId" = $1 AND b."blockedId" = q."userId") OR (b."blockerId" = q."userId" AND b."blockedId" = $1))
        ORDER BY q."createdAt", q."id" LIMIT 1`, [userId]);
      const partner = candidates.rows[0]?.userId;
      if (!partner) return { state: 'waiting' };
      const callId = randomUUID();
      await tx.query('INSERT INTO "CallSession" ("id", "status") VALUES ($1, \'PENDING\')', [callId]);
      await tx.query('INSERT INTO "CallParticipant" ("id", "callId", "userId") VALUES ($1, $2, $3), ($4, $2, $5)', [randomUUID(), callId, userId, randomUUID(), partner]);
      await tx.query('DELETE FROM "QueueEntry" WHERE "userId" IN ($1, $2)', [userId, partner]);
      return { state: 'matched', callId };
    });
  }
  async status(rawUserId: string): Promise<QueueResult | { state: 'idle' }> {
    const userId = parseIdentity(rawUserId);
    return this.db.transaction(async tx => {
      await lock(tx); await expirePendingCalls(tx); await eligible(tx, userId);
      const callId = await activeCall(tx, userId);
      if (callId) return { state: 'matched', callId };
      const q = await tx.query('SELECT "id" FROM "QueueEntry" WHERE "userId" = $1 AND "status" = \'WAITING\' AND "expiresAt" > CURRENT_TIMESTAMP', [userId]);
      return { state: q.rows.length ? 'waiting' : 'idle' };
    });
  }
  async cancel(rawUserId: string): Promise<void> {
    const userId = parseIdentity(rawUserId);
    await this.db.transaction(async tx => { await lock(tx); await tx.query('DELETE FROM "QueueEntry" WHERE "userId" = $1', [userId]); });
  }
  async end(rawUserId: string, rawCallId: string): Promise<void> {
    const userId = parseIdentity(rawUserId);
    if (!callIdSchema.safeParse(rawCallId).success) throw new MatchingError('INVALID_INPUT');
    await this.db.transaction(async tx => {
      await lock(tx);
      const member = await tx.query('SELECT "id" FROM "CallParticipant" WHERE "userId" = $1 AND "callId" = $2', [userId, rawCallId]);
      if (!member.rows.length) throw new MatchingError('NOT_FOUND');
      await tx.query('UPDATE "CallSession" SET "status" = \'ENDED\', "endedAt" = COALESCE("endedAt", CURRENT_TIMESTAMP) WHERE "id" = $1', [rawCallId]);
      await tx.query('UPDATE "CallParticipant" SET "active" = false WHERE "callId" = $1', [rawCallId]);
    });
  }
  async block(rawUserId: string, rawTargetId: string): Promise<void> {
    const userId = parseIdentity(rawUserId), targetId = parseIdentity(rawTargetId);
    if (userId === targetId) throw new MatchingError('INVALID_INPUT');
    await this.db.transaction(async tx => {
      await lock(tx); await eligible(tx, userId);
      const target = await tx.query('SELECT "id" FROM "User" WHERE "id" = $1 AND "deletedAt" IS NULL', [targetId]);
      if (!target.rows.length) throw new MatchingError('NOT_FOUND');
      await tx.query('INSERT INTO "Block" ("id", "blockerId", "blockedId") VALUES ($1, $2, $3) ON CONFLICT ("blockerId", "blockedId") DO NOTHING', [randomUUID(), userId, targetId]);
    });
  }
}
