import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import SettingsNav from '@/components/workspace/SettingsNav';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext } from '@/lib/auth/tenancy';
import { getPlanLimits, getPlanNotice } from '@/lib/plans';
import { getMonthlyUsage } from '@/lib/usage';
import { isSslCommerzConfigured } from '@/lib/billing/sslcommerz';
import MembersSection from '@/components/workspace/MembersSection';
import { getTranslator } from '@/lib/i18n/server';
import SettingsWorkspaceClient, {
  type BillingInvoiceRow,
} from '@/components/workspace/SettingsWorkspaceClient';

export default async function SettingsPage() {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (!ctx.activeCompany || !ctx.role) {
    redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');
  }

  const supabase = await createClient();
  const { t } = await getTranslator();
  const companyId = ctx.activeCompany.id;

  const [
    { data: profile },
    usage,
    { count: memberCount },
    { count: inviteCount },
    { data: invoices },
  ] = await Promise.all([
    supabase.from('profiles').select('full_name, phone').eq('id', ctx.user.id).maybeSingle(),
    getMonthlyUsage(companyId),
    supabase
      .from('memberships')
      .select('user_id', { count: 'exact', head: true })
      .eq('company_id', companyId),
    supabase
      .from('invites')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', companyId)
      .is('accepted_at', null)
      .gt('expires_at', new Date().toISOString()),
    supabase
      .from('billing_invoices')
      .select('id, invoice_number, plan, currency, amount, payment_method, status, issued_at, paid_at')
      .eq('company_id', companyId)
      .order('issued_at', { ascending: false })
      .limit(20),
  ]);

  const planLimits = getPlanLimits(ctx.activeCompany.plan);
  const planExpiryNotice = getPlanNotice({
    plan: ctx.activeCompany.plan,
    planExpiresAt: ctx.activeCompany.plan_expires_at,
    usage: null,
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t('settings.title')} description={t('settings.desc')} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <SettingsNav canManageData={ctx.role === 'owner' || ctx.role === 'admin'} />
        <div className="min-w-0">
      <SettingsWorkspaceClient
        profile={{
          full_name: String(profile?.full_name ?? ''),
          phone: String(profile?.phone ?? ''),
        }}
        company={{
          id: ctx.activeCompany.id,
          name: ctx.activeCompany.name,
          legal_name: ctx.activeCompany.legal_name ?? '',
          plan: ctx.activeCompany.plan,
          plan_expires_at: ctx.activeCompany.plan_expires_at,
          preferred_locale: ctx.activeCompany.preferred_locale ?? 'en',
          whatsapp_phone: ctx.activeCompany.whatsapp_phone ?? '',
          whatsapp_alerts_enabled: ctx.activeCompany.whatsapp_alerts_enabled ?? false,
          email_digest_enabled: ctx.activeCompany.email_digest_enabled ?? true,
          billing_email: ctx.activeCompany.billing_email ?? '',
          bin_vat_number: ctx.activeCompany.bin_vat_number ?? '',
        }}
        role={ctx.role}
        usage={usage}
        limits={{
          shipmentsPerMonth: Number.isFinite(planLimits.shipmentsPerMonth)
            ? planLimits.shipmentsPerMonth
            : null,
          docsPerMonth: Number.isFinite(planLimits.docsPerMonth)
            ? planLimits.docsPerMonth
            : null,
          seats: Number.isFinite(planLimits.seats) ? planLimits.seats : null,
        }}
        seatsUsed={(memberCount ?? 0) + (inviteCount ?? 0)}
        planExpiryNotice={planExpiryNotice}
        initialInvoices={(invoices ?? []) as BillingInvoiceRow[]}
        sslcommerzEnabled={isSslCommerzConfigured()}
        teamSection={<MembersSection currentUserId={ctx.user.id} currentRole={ctx.role} />}
      />
        </div>
      </div>
    </div>
  );
}
