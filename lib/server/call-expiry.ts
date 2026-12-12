import type { SqlClient } from './matching';
/** Caller must already hold MatchLock. Only pre-media states are handled here. */
export async function expirePendingCalls(tx: SqlClient): Promise<number> {
 const expired = await tx.query<{id:string}>(`UPDATE "CallSession" SET "status"='ENDED', "endedAt"=COALESCE("endedAt",CURRENT_TIMESTAMP)
   WHERE "status" IN ('PENDING','CONSENTED') AND "createdAt" <= CURRENT_TIMESTAMP - INTERVAL '5 minutes' RETURNING "id"`);
 for (const call of expired.rows) await tx.query('UPDATE "CallParticipant" SET "active"=false WHERE "callId"=$1',[call.id]);
 return expired.rows.length;
}
