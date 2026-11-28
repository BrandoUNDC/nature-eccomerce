import fs from 'fs';
import path from 'path';
import mysql, { Pool, PoolConnection, SslOptions } from 'mysql2/promise';
import { env } from '../config/env';

let poolInstance: Pool | null = null;

function buildSslConfig(): SslOptions | undefined {
  if (!env.DB_SSL) return undefined;
  return {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED,
  };
}

function resolveSchemaSqlPath(): string {
  const localPath = path.resolve(__dirname, 'schema.sql');
  if (fs.existsSync(localPath)) return localPath;
  return path.resolve(__dirname, '../../src/database/schema.sql');
}

export function getPool(): Pool {
  if (!poolInstance) {
    poolInstance = mysql.createPool({
      host: env.DB_HOST,
      port: env.DB_PORT,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      database: env.DB_NAME,
      ssl: buildSslConfig(),
      waitForConnections: true,
      connectionLimit: env.DB_CONNECTION_LIMIT,
      queueLimit: 0,
      decimalNumbers: true,
      timezone: 'local',
    });
  }
  return poolInstance;
}

export async function ensureDatabaseAndSchema(): Promise<void> {
  const schemaSql = fs.readFileSync(resolveSchemaSqlPath(), 'utf-8');

  if (env.DB_AUTO_CREATE) {
    const bootstrapConn = await mysql.createConnection({
      host: env.DB_HOST,
      port: env.DB_PORT,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      ssl: buildSslConfig(),
      multipleStatements: true,
    });

    try {
      const safeDbName = env.DB_NAME.replace(/[^a-zA-Z0-9_]/g, '');
      await bootstrapConn.query(
        `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
      );
      await bootstrapConn.changeUser({ database: safeDbName });
      await bootstrapConn.query(schemaSql);
    } finally {
      await bootstrapConn.end();
    }
    return;
  }

  // Managed Cloud MySQL mode (e.g. Azure Database for MySQL where DB already exists)
  const directConn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: buildSslConfig(),
    multipleStatements: true,
  });

  try {
    await directConn.query(schemaSql);
  } finally {
    await directConn.end();
  }
}

export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
