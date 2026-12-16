import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { isExpectedIdlePoolDisconnect } from '../utils/sqlPoolErrorGuard.ts';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = (): Pool => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      allowExitOnIdle: false,
    });

    global._postgresPool.on('error', (err) => {
      if (isExpectedIdlePoolDisconnect(err)) {
        return;
      }
      console.warn(
        'SQL pool client notice:',
        err instanceof Error ? err.message : String(err)
      );
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
