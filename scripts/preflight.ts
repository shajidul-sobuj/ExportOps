/**
 * ExportOps Production Preflight Checker (Section 18 Launch Checklist).
 *
 * Verifies:
 *  1. Required web/worker env vars (prints SET / MISSING — never logs values).
 *  2. Remaining [FILL] business/legal placeholders in public pages.
 *  3. Optional live /api/health probe when NEXT_PUBLIC_APP_URL is configured.
 *
 * Usage:
 *   cd web && npx tsx ../scripts/preflight.ts
 */

import fs from 'fs';
import path from 'path';

const REQUIRED_WEB_VARS = [
  'NEXT_PUBLIC_APP_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'WORKER_URL',
  'WORKER_SECRET',
  'CRON_SECRET',
  'ADMIN_EMAILS',
];

const OPTIONAL_WEB_VARS = [
  'RESEND_API_KEY',
  'EMAIL_FROM',
  'OPS_EMAIL',
  'NEXT_PUBLIC_SENTRY_DSN',
  'WHATSAPP_ACCESS_TOKEN',
  'WHATSAPP_PHONE_NUMBER_ID',
  'SSLCOMMERZ_STORE_ID',
  'SSLCOMMERZ_STORE_PASSWORD',
];

const PUBLIC_FILES_TO_CHECK = [
  'web/app/(public)/layout.tsx',
  'web/app/(public)/pricing/page.tsx',
  'web/app/(public)/terms/page.tsx',
  'web/app/(public)/privacy/page.tsx',
];

async function main() {
  // Works from the repo root or from web/ (where tsx is installed).
  const root = fs.existsSync(path.join(process.cwd(), 'web')) ? process.cwd() : path.resolve(process.cwd(), '..');
  let blockers = 0;

  console.log('\n=== ExportOps Production Preflight Check ===\n');

  console.log('1. Required Web Environment Variables:');
  for (const key of REQUIRED_WEB_VARS) {
    const present = Boolean(process.env[key]?.trim());
    if (!present) blockers += 1;
    console.log(`   [${present ? 'OK' : 'MISSING'}] ${key}`);
  }

  console.log('\n2. Recommended Production Variables (Email & Monitoring):');
  for (const key of OPTIONAL_WEB_VARS) {
    const present = Boolean(process.env[key]?.trim());
    console.log(`   [${present ? 'OK' : 'WARN'}]    ${key}`);
  }

  const demoFlag = process.env.ENABLE_DEMO_LOGIN;
  if (demoFlag === 'true') {
    blockers += 1;
    console.log('\n   [FAIL] ENABLE_DEMO_LOGIN=true should be false in production.');
  } else {
    console.log('\n   [OK]   Demo login disabled for production.');
  }

  console.log('\n3. Public [FILL] Business & Legal Placeholders:');
  let fillCount = 0;
  for (const rel of PUBLIC_FILES_TO_CHECK) {
    const full = path.join(root, rel);
    if (!fs.existsSync(full)) continue;
    const lines = fs.readFileSync(full, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      if (line.includes('[FILL')) {
        fillCount += 1;
        console.log(`   [FILL] ${rel}:${idx + 1}`);
      }
    });
  }
  // Business details live in web/lib/site-config.ts; a `null` value still renders as [FILL: …].
  const siteConfigRel = 'web/lib/site-config.ts';
  const siteConfigPath = path.join(root, siteConfigRel);
  if (fs.existsSync(siteConfigPath)) {
    fs.readFileSync(siteConfigPath, 'utf8')
      .split('\n')
      .forEach((line, idx) => {
        const m = line.match(/^\s+(\w+): null as string \| null/);
        if (m) {
          fillCount += 1;
          console.log(`   [FILL] ${siteConfigRel}:${idx + 1} (${m[1]})`);
        }
      });
  }
  if (fillCount === 0) {
    console.log('   [OK]   All public [FILL] placeholders completed.');
  } else {
    blockers += 1;
    console.log(`   -> ${fillCount} placeholder(s) remaining before public launch.`);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl) {
    console.log(`\n4. Live Health Check (${appUrl.replace(/\/+$/, '')}/api/health):`);
    try {
      const res = await fetch(`${appUrl.replace(/\/+$/, '')}/api/health`, {
        signal: AbortSignal.timeout(8_000),
      });
      const json = (await res.json()) as { ok?: boolean; db?: boolean; worker?: boolean };
      console.log(`   HTTP ${res.status} · ok=${json.ok} · db=${json.db} · worker=${json.worker}`);
      if (!res.ok || !json.db || !json.worker) blockers += 1;
    } catch (err) {
      blockers += 1;
      console.log(`   [FAIL] Could not reach /api/health: ${err instanceof Error ? err.message : 'error'}`);
    }
  } else {
    console.log('\n4. Live Health Check: skipped (NEXT_PUBLIC_APP_URL not set).');
  }

  console.log(`\n=== Summary: ${blockers === 0 ? 'READY FOR LAUNCH' : `${blockers} blocker(s) remaining`} ===\n`);
  process.exit(blockers === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
