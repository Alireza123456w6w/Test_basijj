import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

async function main() {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  let accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

  if (!token) {
    console.error('Error: CLOUDFLARE_API_TOKEN environment variable is required.');
    process.exit(1);
  }

  if (!accountId) {
    const accountsRes = await fetch('https://api.cloudflare.com/client/v4/accounts', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const accountsJson = await accountsRes.json();
    if (!accountsJson.success || !accountsJson.result?.length) {
      console.error(
        'Error: Could not discover Cloudflare Account ID. Grant "Account Settings: Read" permission to the token or set CLOUDFLARE_ACCOUNT_ID.'
      );
      process.exit(1);
    }
    accountId = accountsJson.result[0].id;
  }

  const outFile = path.resolve('dist/worker.mjs');
  await build({
    entryPoints: [path.resolve('worker/index.ts')],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    outfile: outFile,
  });

  const workerCode = fs.readFileSync(outFile, 'utf8');
  const scriptName = 'basij-dastgheib-kangavar-portal';

  const form = new FormData();
  form.append(
    'metadata',
    new Blob(
      [
        JSON.stringify({
          main_module: 'worker.mjs',
          compatibility_date: '2026-12-01',
        }),
      ],
      { type: 'application/json' }
    )
  );
  form.append('worker.mjs', new Blob([workerCode], { type: 'application/javascript+module' }), 'worker.mjs');

  const uploadRes = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/scripts/${scriptName}`,
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );
  const uploadJson = await uploadRes.json();
  if (!uploadRes.ok) {
    console.error('Cloudflare Worker deployment failed:', JSON.stringify(uploadJson));
    process.exit(1);
  }

  console.log('Cloudflare Worker deployed successfully:', scriptName);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
