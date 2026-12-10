import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/tenancy';
import { hasDemoSessionCookie } from '@/lib/auth/demo';
import TradeResearchClient from '@/components/workspace/TradeResearchClient';

export const dynamic = 'force-dynamic';

export default async function TradeResearchPage() {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login?next=/research');
  }
  if (!ctx.activeCompany) {
    redirect(ctx.isPlatformAdmin ? '/admin' : '/onboarding');
  }

  const hasGoogleCse = Boolean(
    process.env.GOOGLE_SEARCH_API_KEY?.trim() && process.env.GOOGLE_SEARCH_CX?.trim()
  );
  const hasGeminiGrounding = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOcrWorker = Boolean(
    process.env.WORKER_URL?.trim() && process.env.WORKER_SECRET?.trim()
  );
  const isDemoMode = await hasDemoSessionCookie();

  return (
    <TradeResearchClient
      hasGoogleCse={hasGoogleCse}
      hasGeminiGrounding={hasGeminiGrounding}
      hasOcrWorker={hasOcrWorker}
      isDemoMode={isDemoMode}
    />
  );
}
