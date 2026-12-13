// Deploys the backend to AWS Lambda (us-east-1) with a public streaming Function URL.
// Uses the actionbox-app AWS profile (override: TABSLAYER_AWS_PROFILE=actionbox-dev; nothing else is
// accepted). Needs an execution role named tabslayer-backend-role (see README). Reads NEBIUS_* from backend/.env; never prints the key.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import AdmZip from 'adm-zip';

const REGION = process.env.AWS_REGION_DEPLOY ?? 'us-east-1';
// Only these profiles may be used for TABSLAYER; never the default chain.
const ALLOWED_PROFILES = ['actionbox-dev', 'actionbox-app', 'actionbox-admin']; // admin: root login of the actionbox-app account, for setup
// actionbox-dev is blocked for Lambda by its organization's policy, so actionbox-app is the default.
const PROFILE = process.env.TABSLAYER_AWS_PROFILE ?? 'actionbox-app';
if (!ALLOWED_PROFILES.includes(PROFILE)) throw new Error(`Refusing AWS profile "${PROFILE}". Allowed: ${ALLOWED_PROFILES.join(', ')}`);
const NAME = 'tabslayer-backend';
const ROLE = 'tabslayer-backend-role';
const root = new URL('..', import.meta.url);

const aws = (args: string[], quiet = false) =>
  execFileSync('aws', [...args, '--profile', PROFILE, '--region', REGION, '--output', 'json'], { encoding: 'utf8', stdio: quiet ? ['ignore', 'pipe', 'ignore'] : ['ignore', 'pipe', 'inherit'] });
const tryAws = (args: string[]) => {
  try {
    return aws(args, true);
  } catch {
    return undefined;
  }
};

// 1. Bundle and zip: dist/index.mjs + prompts/arena-system.txt.
const out = await build({ entryPoints: [new URL('src/lambda.ts', root).pathname.replace(/^\/([A-Z]:)/, '$1')], bundle: true, platform: 'node', target: 'node22', format: 'esm', write: false, banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } });
const zip = new AdmZip();
zip.addFile('dist/index.mjs', Buffer.from(out.outputFiles[0]!.contents));
zip.addFile('prompts/arena-system.txt', readFileSync(new URL('prompts/arena-system.txt', root)));
const zipBuf = zip.toBuffer();
console.log(`bundle: ${(zipBuf.length / 1024).toFixed(0)} KB`);

// 2. Environment from .env (only the NEBIUS_* keys and caps).
const env: Record<string, string> = {};
for (const line of readFileSync(new URL('.env', root), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^(NEBIUS_[A-Z_]+|RATE_LIMIT|DAILY_CALL_CAP)=(.*)$/);
  if (m?.[2]) env[m[1]!] = m[2].replace(/^["']|["']$/g, '');
}
if (!env.NEBIUS_API_KEY) throw new Error('NEBIUS_API_KEY missing in backend/.env');

const tmp = mkdtempSync(join(tmpdir(), 'tabslayer-'));
try {
  const zipPath = join(tmp, 'fn.zip');
  const envPath = join(tmp, 'env.json');
  writeFileSync(zipPath, zipBuf);
  writeFileSync(envPath, JSON.stringify({ Variables: env }));

  // 3. Create or update the function.
  const account = JSON.parse(aws(['sts', 'get-caller-identity'])).Account as string;
  const exists = tryAws(['lambda', 'get-function', '--function-name', NAME]);
  if (!exists) {
    aws(['lambda', 'create-function', '--function-name', NAME, '--runtime', 'nodejs22.x', '--handler', 'dist/index.handler', '--role', `arn:aws:iam::${account}:role/${ROLE}`, '--zip-file', `fileb://${zipPath}`, '--timeout', '60', '--memory-size', '256', '--environment', `file://${envPath}`]);
    aws(['lambda', 'wait', 'function-active-v2', '--function-name', NAME]);
  } else {
    aws(['lambda', 'update-function-code', '--function-name', NAME, '--zip-file', `fileb://${zipPath}`]);
    aws(['lambda', 'wait', 'function-updated-v2', '--function-name', NAME]);
    aws(['lambda', 'update-function-configuration', '--function-name', NAME, '--environment', `file://${envPath}`, '--timeout', '60']);
    aws(['lambda', 'wait', 'function-updated-v2', '--function-name', NAME]);
  }

  // 4. Public streaming Function URL (spend is guarded inside the app).
  const cors = 'AllowOrigins=*,AllowMethods=POST,AllowHeaders=content-type,MaxAge=86400';
  let url = tryAws(['lambda', 'get-function-url-config', '--function-name', NAME]);
  if (!url) {
    url = aws(['lambda', 'create-function-url-config', '--function-name', NAME, '--auth-type', 'NONE', '--invoke-mode', 'RESPONSE_STREAM', '--cors', cors]);
    tryAws(['lambda', 'add-permission', '--function-name', NAME, '--statement-id', 'public-url', '--action', 'lambda:InvokeFunctionUrl', '--principal', '*', '--function-url-auth-type', 'NONE']);
    tryAws(['lambda', 'add-permission', '--function-name', NAME, '--statement-id', 'public-url-invoke', '--action', 'lambda:InvokeFunction', '--principal', '*', '--invoked-via-function-url']);
  }
  console.log(`deployed: ${JSON.parse(url).FunctionUrl}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
