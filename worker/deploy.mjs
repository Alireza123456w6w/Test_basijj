import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const CF_API = 'https://api.cloudflare.com/client/v4';
const SCRIPT_NAME = 'dast-gheyb-basij';
const D1_DB_NAME = 'db_basijj';

async function cfRequest(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(`Cloudflare API error (${url}): ${JSON.stringify(data.errors || data)}`);
  }
  return data.result;
}

async function ensureD1Database(accountId, token) {
  const existing = await cfRequest(
    `${CF_API}/accounts/${accountId}/d1/database?name=${encodeURIComponent(D1_DB_NAME)}`,
    token
  );
  let db = Array.isArray(existing)
    ? existing.find((item) => item.name === D1_DB_NAME)
    : null;

  if (!db) {
    db = await cfRequest(`${CF_API}/accounts/${accountId}/d1/database`, token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: D1_DB_NAME }),
    });
    console.log(`Created Cloudflare D1 database: ${D1_DB_NAME} (${db.uuid})`);
  } else {
    console.log(`Using existing Cloudflare D1 database: ${D1_DB_NAME} (${db.uuid})`);
  }

  const schemaSql = fs.readFileSync(path.resolve('worker/schema.sql'), 'utf8');
  await cfRequest(`${CF_API}/accounts/${accountId}/d1/database/${db.uuid}/query`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql: schemaSql }),
  });
  console.log('Applied D1 schema (worker/schema.sql) successfully.');

  return db.uuid;
}

async function main() {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  let accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

  if (!token) {
    console.error('Error: CLOUDFLARE_API_TOKEN environment variable is required.');
    process.exit(1);
  }

  if (!accountId) {
    const accounts = await cfRequest(`${CF_API}/accounts`, token);
    if (!Array.isArray(accounts) || !accounts.length) {
      console.error(
        'Error: Could not discover Cloudflare Account ID. Grant "Account Settings: Read", "D1: Edit", and "Workers Scripts: Edit" permissions or set CLOUDFLARE_ACCOUNT_ID.'
      );
      process.exit(1);
    }
    accountId = accounts[0].id;
  }

  const dbId = await ensureD1Database(accountId, token);

  const outFile = path.resolve('dist/worker.mjs');
  await build({
    entryPoints: [path.resolve('worker/index.ts')],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    outfile: outFile,
  });

  const workerCode = fs.readFileSync(outFile, 'utf8');

  const form = new FormData();
  form.append(
    'metadata',
    new Blob(
      [
        JSON.stringify({
          main_module: 'worker.mjs',
          compatibility_date: '2026-12-01',
          keep_bindings: ['secret_text', 'r2_bucket'],
          bindings: [
            {
              type: 'd1',
              name: 'DB',
              id: dbId,
            },
            {
              type: 'plain_text',
              name: 'ALLOWED_ORIGIN',
              text:
                process.env.ALLOWED_ORIGIN ||
                'https://alireza123456w6w.github.io,https://*.vercel.app,http://localhost:3000',
            },
          ],
        }),
      ],
      { type: 'application/json' }
    )
  );
  form.append('worker.mjs', new Blob([workerCode], { type: 'application/javascript+module' }), 'worker.mjs');

  const uploadRes = await fetch(
    `${CF_API}/accounts/${accountId}/workers/scripts/${SCRIPT_NAME}`,
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );
  const uploadJson = await uploadRes.json();
  if (!uploadRes.ok || !uploadJson.success) {
    console.error('Cloudflare Worker deployment failed:', JSON.stringify(uploadJson));
    process.exit(1);
  }

  // Enable workers.dev subdomain for this Worker and resolve live URL
  await cfRequest(
    `${CF_API}/accounts/${accountId}/workers/scripts/${SCRIPT_NAME}/subdomain`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true }),
    }
  );

  const subRes = await cfRequest(`${CF_API}/accounts/${accountId}/workers/subdomain`, token);
  const workerUrl = `https://${SCRIPT_NAME}.${subRes.subdomain}.workers.dev`;
  console.log(`Cloudflare Worker deployed with D1 binding at: ${workerUrl}`);

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `worker_url=${workerUrl}\n`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
