'use client';

import { CheckCircle2, HelpCircle, UserRoundCheck, XCircle, type LucideIcon } from 'lucide-react';
import { useLanguage } from '@/components/domain/LanguageContext';
import { Badge, Card, CardHeader, type Tone } from '@/components/ui';
import { formatDhakaDate } from '@/lib/format';
import type { MessageKey } from '@/lib/i18n/translations';
import type { GateResult, GateStage } from '@/lib/shipments/verdict';

export interface GateVerdict {
  stage: GateStage;
  result: GateResult;
  reasons: string[];
  present_by: string | null;
}

const LOOK: Record<GateResult, { tone: Tone; icon: LucideIcon; label: MessageKey }> = {
  pass: { tone: 'ok', icon: CheckCircle2, label: 'gate.pass' },
  fail: { tone: 'err', icon: XCircle, label: 'gate.fail' },
  needs_person: { tone: 'warn', icon: UserRoundCheck, label: 'gate.needs_person' },
  cannot_tell: { tone: 'neutral', icon: HelpCircle, label: 'gate.cannot_tell' },
};
const SHOWN = 4;

/** Ship gate and bank gate side by side, each with the reasons it has not passed. */
export default function LcGatesCard({ verdicts }: { verdicts: GateVerdict[] }) {
  const { t } = useLanguage();
  return (
    <Card>
      <CardHeader title={t('gate.title')} description={t('gate.desc')} />
      <div className="grid divide-y divide-line border-t border-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        {(['ship', 'bank'] as const).map((stage) => {
          const v = verdicts.find((x) => x.stage === stage);
          const look = v ? LOOK[v.result] : null;
          return (
            <section key={stage} className="px-5 py-4" aria-label={t(`gate.${stage}`)}>
              <p className="text-xs text-ink-3">{t(`gate.${stage}_hint`)}</p>
              <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink-1">{t(`gate.${stage}`)}</h3>
                <Badge tone={look?.tone ?? 'neutral'} icon={look?.icon}>
                  {t(look?.label ?? 'gate.not_run')}
                </Badge>
              </div>
              {v && v.reasons.length > 0 && (
                <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-ink-2">
                  {v.reasons.slice(0, SHOWN).map((reason) => (
                    <li key={reason} className="break-words">{reason}</li>
                  ))}
                  {v.reasons.length > SHOWN && (
                    <li>
                      <details>
                        <summary className="cursor-pointer rounded text-xs font-medium text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
                          {t('gate.more_reasons', { count: v.reasons.length - SHOWN })}
                        </summary>
                        <ul className="mt-1.5 space-y-1.5">
                          {v.reasons.slice(SHOWN).map((reason) => (
                            <li key={reason} className="break-words">{reason}</li>
                          ))}
                        </ul>
                      </details>
                    </li>
                  )}
                </ul>
              )}
              {stage === 'bank' && v?.present_by && (
                <p className="mt-3 text-xs tabular-nums text-ink-2">{t('gate.present_by', { date: formatDhakaDate(v.present_by) })}</p>
              )}
            </section>
          );
        })}
      </div>
    </Card>
  );
}
