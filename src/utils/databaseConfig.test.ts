import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDatabaseConfig } from './databaseConfig';

test('defaults to file persistence when no database env vars are set', () => {
  const cfg = resolveDatabaseConfig({});
  assert.equal(cfg.dialect, 'file');
});

test('detects PostgreSQL from DATABASE_URL and respects sslmode=require', () => {
  const cfg = resolveDatabaseConfig({
    DATABASE_URL: 'postgresql://basij:secret@pg.pufferland.local:5432/basij_db?sslmode=require',
  });
  assert.equal(cfg.dialect, 'postgres');
  assert.equal(cfg.ssl, true);
  assert.ok(cfg.connectionUrl?.includes('pg.pufferland.local'));
});

test('detects MySQL / MariaDB from DATABASE_URL or DB_TYPE=mysql', () => {
  const urlCfg = resolveDatabaseConfig({
    DATABASE_URL: 'mysql://basij:secret@mysql.pufferland.local:3306/basij_db',
  });
  assert.equal(urlCfg.dialect, 'mysql');

  const fieldCfg = resolveDatabaseConfig({
    DB_TYPE: 'mysql',
    DB_HOST: 'localhost',
    DB_PORT: '3306',
    DB_NAME: 'basij_db',
    DB_USER: 'root',
    DB_PASSWORD: 'pw',
  });
  assert.equal(fieldCfg.dialect, 'mysql');
  assert.equal(fieldCfg.port, 3306);
});
