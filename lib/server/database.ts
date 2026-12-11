import { Pool } from 'pg';
import { postgresDatabase } from './postgres';
const globalDb = globalThis as typeof globalThis & { polytalkPool?: Pool };
export function getDatabase() {
  if (!process.env.DATABASE_URL) throw new Error('Database is not configured');
  const pool = globalDb.polytalkPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 5000 });
  globalDb.polytalkPool = pool;
  return postgresDatabase(pool);
}
