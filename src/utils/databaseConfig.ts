export type DatabaseDialect = 'postgres' | 'mysql' | 'file';

export interface ResolvedDatabaseConfig {
  dialect: DatabaseDialect;
  connectionUrl?: string;
  host?: string;
  port?: number;
  database?: string;
  user?: string;
  password?: string;
  ssl: boolean;
}

export function resolveDatabaseConfig(
  env: Record<string, string | undefined> = {}
): ResolvedDatabaseConfig {
  const rawUrl = (env.DATABASE_URL || env.POSTGRES_URL || env.MYSQL_URL || '').trim();
  const ssl =
    env.DB_SSL === 'true' ||
    env.PGSSLMODE === 'require' ||
    /[?&]sslmode=require/i.test(rawUrl) ||
    /[?&]ssl=true/i.test(rawUrl);

  if (rawUrl) {
    if (/^(postgres|postgresql):\/\//i.test(rawUrl)) {
      return { dialect: 'postgres', connectionUrl: rawUrl, ssl };
    }
    if (/^(mysql|mariadb):\/\//i.test(rawUrl)) {
      return { dialect: 'mysql', connectionUrl: rawUrl, ssl };
    }
  }

  const host = (env.DB_HOST || env.PGHOST || env.MYSQL_HOST || '').trim();
  const database = (env.DB_NAME || env.PGDATABASE || env.MYSQL_DATABASE || '').trim();
  const user = (env.DB_USER || env.PGUSER || env.MYSQL_USER || '').trim();
  const password = (env.DB_PASSWORD || env.PGPASSWORD || env.MYSQL_PASSWORD || '').trim();
  const portRaw = (env.DB_PORT || env.PGPORT || env.MYSQL_PORT || '').trim();
  const explicitType = (env.DB_TYPE || '').trim().toLowerCase();

  if (host && database && user) {
    const isMysql =
      explicitType === 'mysql' ||
      explicitType === 'mariadb' ||
      portRaw === '3306' ||
      Boolean(env.MYSQL_HOST);
    const defaultPort = isMysql ? 3306 : 5432;
    const port = Number(portRaw) || defaultPort;
    return {
      dialect: isMysql ? 'mysql' : 'postgres',
      host,
      port,
      database,
      user,
      password,
      ssl,
    };
  }

  return { dialect: 'file', ssl: false };
}
