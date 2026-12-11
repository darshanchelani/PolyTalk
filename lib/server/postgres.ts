import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import type { Database, SqlClient } from './matching';

/** Domain transaction callbacks must not perform external side effects: retry can run them again. */
export function postgresDatabase(pool: Pool): Database {
  return { async transaction<T>(fn: (client: SqlClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const client: PoolClient = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ async query<R extends Record<string, unknown>>(sql: string, params?: unknown[]) {
          const response = await client.query<R & QueryResultRow>(sql, params);
          return { rows: response.rows };
        }});
        await client.query('COMMIT');
        return result;
      } catch (error) {
        try { await client.query('ROLLBACK'); } catch { /* preserve original error */ }
        const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
        if (attempt >= 2 || (code !== '40001' && code !== '40P01')) throw error;
      } finally { client.release(); }
    }
  }};
}
