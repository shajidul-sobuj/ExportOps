/**
 * ExportOps development / staging seed script (Section 14.3).
 * Creates two isolated test companies with users and loads sample data.
 *
 * SAFETY: Refuses to run unless ALLOW_SEED=true and NODE_ENV !== 'production'.
 *
 * Usage:
 *   ALLOW_SEED=true NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/seed.ts
 */

import { createClient } from '@supabase/supabase-js';

async function main() {
  if (process.env.NODE_ENV === 'production' || process.env.ALLOW_SEED !== 'true') {
    console.error('Refusing to run seed script: set ALLOW_SEED=true in a non-production environment.');
    process.exit(1);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const seeds = [
    { email: 'owner-alpha@exportops.test', password: 'ExportOps2026!', name: 'Rafiqul Islam', company: 'Alpha Garments Ltd' },
    { email: 'owner-beta@exportops.test', password: 'ExportOps2026!', name: 'Nusrat Jahan', company: 'Beta Knitwear Ltd' },
  ];

  for (const s of seeds) {
    const { data: created, error } = await admin.auth.admin.createUser({
      email: s.email,
      password: s.password,
      email_confirm: true,
      user_metadata: { full_name: s.name, terms_accepted_at: new Date().toISOString() },
    });
    if (error && !error.message.includes('already')) {
      throw error;
    }

    const userId = created?.user?.id;
    if (!userId) continue;

    const { data: company } = await admin
      .from('companies')
      .insert({ name: s.company })
      .select('id')
      .single();

    if (company) {
      await admin.from('memberships').insert({
        company_id: company.id,
        user_id: userId,
        role: 'owner',
      });
      console.log(`Seeded ${s.company} (${company.id}) for ${s.email}`);
    }
  }

  console.log('Seed completed.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
