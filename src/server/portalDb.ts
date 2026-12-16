import { Pool, type PoolConfig } from 'pg';
import mysql from 'mysql2/promise';
import { resolveDatabaseConfig, type DatabaseDialect } from '../utils/databaseConfig.ts';

let pgPool: Pool | null = null;
let mysqlPool: mysql.Pool | null = null;
let activeDialect: DatabaseDialect = 'file';
let initPromise: Promise<DatabaseDialect> | null = null;
let lastDbError: string | undefined;

export function getActiveDatabaseDialect(): DatabaseDialect {
  return activeDialect;
}

export function getLastDatabaseError(): string | undefined {
  return lastDbError;
}

export function isSqlConfigured(): boolean {
  return resolveDatabaseConfig(process.env).dialect !== 'file';
}

async function createAndInitSqlClient(): Promise<DatabaseDialect> {
  const cfg = resolveDatabaseConfig(process.env);
  if (cfg.dialect === 'file') {
    activeDialect = 'file';
    lastDbError = undefined;
    return 'file';
  }

  try {
    if (cfg.dialect === 'postgres') {
      const poolConfig: PoolConfig = cfg.connectionUrl
        ? {
            connectionString: cfg.connectionUrl,
            ssl: cfg.ssl ? { rejectUnauthorized: false } : undefined,
            max: 10,
            connectionTimeoutMillis: 8000,
          }
        : {
            host: cfg.host,
            port: cfg.port ?? 5432,
            database: cfg.database,
            user: cfg.user,
            password: cfg.password,
            ssl: cfg.ssl ? { rejectUnauthorized: false } : undefined,
            max: 10,
            connectionTimeoutMillis: 8000,
          };

      const pool = new Pool(poolConfig);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS portal_kv (
          key VARCHAR(128) PRIMARY KEY,
          value_json TEXT NOT NULL,
          updated_at_iso VARCHAR(64) NOT NULL
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS portal_media (
          key VARCHAR(255) PRIMARY KEY,
          content_type VARCHAR(128) NOT NULL,
          size_bytes INTEGER NOT NULL,
          data_base64 TEXT NOT NULL,
          uploaded_at_iso VARCHAR(64) NOT NULL
        );
      `);
      pgPool = pool;
      activeDialect = 'postgres';
      lastDbError = undefined;
      return 'postgres';
    }

    const pool = cfg.connectionUrl
      ? mysql.createPool({
          uri: cfg.connectionUrl,
          waitForConnections: true,
          connectionLimit: 10,
          connectTimeout: 8000,
          ssl: cfg.ssl ? { rejectUnauthorized: false } : undefined,
        })
      : mysql.createPool({
          host: cfg.host,
          port: cfg.port ?? 3306,
          database: cfg.database,
          user: cfg.user,
          password: cfg.password,
          waitForConnections: true,
          connectionLimit: 10,
          connectTimeout: 8000,
          ssl: cfg.ssl ? { rejectUnauthorized: false } : undefined,
        });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS portal_kv (
        \`key\` VARCHAR(128) PRIMARY KEY,
        value_json LONGTEXT NOT NULL,
        updated_at_iso VARCHAR(64) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS portal_media (
        \`key\` VARCHAR(255) PRIMARY KEY,
        content_type VARCHAR(128) NOT NULL,
        size_bytes INT NOT NULL,
        data_base64 LONGTEXT NOT NULL,
        uploaded_at_iso VARCHAR(64) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    mysqlPool = pool;
    activeDialect = 'mysql';
    lastDbError = undefined;
    return 'mysql';
  } catch (err) {
    lastDbError = err instanceof Error ? err.message : String(err);
    initPromise = null;
    throw err;
  }
}

export async function ensureSqlDbReady(): Promise<DatabaseDialect> {
  if (!initPromise) {
    initPromise = createAndInitSqlClient();
  }
  return initPromise;
}

export async function readPortalStoreFromSql(): Promise<string | null> {
  const dialect = await ensureSqlDbReady();
  if (dialect === 'postgres' && pgPool) {
    const res = await pgPool.query<{ value_json: string }>(
      'SELECT value_json FROM portal_kv WHERE key = $1 LIMIT 1',
      ['portal_store']
    );
    return res.rows[0]?.value_json ?? null;
  }
  if (dialect === 'mysql' && mysqlPool) {
    const [rows] = await mysqlPool.query<mysql.RowDataPacket[]>(
      'SELECT value_json FROM portal_kv WHERE `key` = ? LIMIT 1',
      ['portal_store']
    );
    const val = rows[0]?.value_json;
    return typeof val === 'string' ? val : null;
  }
  return null;
}

export async function writePortalStoreToSql(
  valueJson: string,
  updatedAtIso: string
): Promise<void> {
  const dialect = await ensureSqlDbReady();
  if (dialect === 'postgres' && pgPool) {
    await pgPool.query(
      `INSERT INTO portal_kv (key, value_json, updated_at_iso)
       VALUES ($1, $2, $3)
       ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, updated_at_iso = excluded.updated_at_iso`,
      ['portal_store', valueJson, updatedAtIso]
    );
    return;
  }
  if (dialect === 'mysql' && mysqlPool) {
    await mysqlPool.query(
      `INSERT INTO portal_kv (\`key\`, value_json, updated_at_iso)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE value_json = VALUES(value_json), updated_at_iso = VALUES(updated_at_iso)`,
      ['portal_store', valueJson, updatedAtIso]
    );
  }
}

export async function saveMediaToSql(
  key: string,
  contentType: string,
  sizeBytes: number,
  buffer: Buffer,
  uploadedAtIso: string
): Promise<void> {
  const dialect = await ensureSqlDbReady();
  const b64 = buffer.toString('base64');
  if (dialect === 'postgres' && pgPool) {
    await pgPool.query(
      `INSERT INTO portal_media (key, content_type, size_bytes, data_base64, uploaded_at_iso)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (key) DO UPDATE SET content_type = excluded.content_type, size_bytes = excluded.size_bytes, data_base64 = excluded.data_base64, uploaded_at_iso = excluded.uploaded_at_iso`,
      [key, contentType, sizeBytes, b64, uploadedAtIso]
    );
    return;
  }
  if (dialect === 'mysql' && mysqlPool) {
    await mysqlPool.query(
      `INSERT INTO portal_media (\`key\`, content_type, size_bytes, data_base64, uploaded_at_iso)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE content_type = VALUES(content_type), size_bytes = VALUES(size_bytes), data_base64 = VALUES(data_base64), uploaded_at_iso = VALUES(uploaded_at_iso)`,
      [key, contentType, sizeBytes, b64, uploadedAtIso]
    );
  }
}

export async function readMediaFromSql(
  key: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const dialect = await ensureSqlDbReady();
  if (dialect === 'postgres' && pgPool) {
    const res = await pgPool.query<{ content_type: string; data_base64: string }>(
      'SELECT content_type, data_base64 FROM portal_media WHERE key = $1 LIMIT 1',
      [key]
    );
    const row = res.rows[0];
    if (!row?.data_base64) return null;
    return {
      buffer: Buffer.from(row.data_base64, 'base64'),
      contentType: row.content_type || 'image/jpeg',
    };
  }
  if (dialect === 'mysql' && mysqlPool) {
    const [rows] = await mysqlPool.query<mysql.RowDataPacket[]>(
      'SELECT content_type, data_base64 FROM portal_media WHERE `key` = ? LIMIT 1',
      [key]
    );
    const row = rows[0];
    if (!row || typeof row.data_base64 !== 'string') return null;
    return {
      buffer: Buffer.from(row.data_base64, 'base64'),
      contentType: String(row.content_type || 'image/jpeg'),
    };
  }
  return null;
}

export async function checkSqlHealth(): Promise<{
  connected: boolean;
  dialect: DatabaseDialect;
  error?: string;
}> {
  if (!isSqlConfigured()) {
    return { connected: true, dialect: 'file' };
  }
  try {
    const dialect = await ensureSqlDbReady();
    if (dialect === 'postgres' && pgPool) {
      await pgPool.query('SELECT 1');
      return { connected: true, dialect: 'postgres' };
    }
    if (dialect === 'mysql' && mysqlPool) {
      await mysqlPool.query('SELECT 1');
      return { connected: true, dialect: 'mysql' };
    }
    return { connected: true, dialect: 'file' };
  } catch (err) {
    return {
      connected: false,
      dialect: resolveDatabaseConfig(process.env).dialect,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
