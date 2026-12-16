'use client';

import React from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/feedback';
import { useLanguage } from '@/components/domain/LanguageContext';
import { SHORTCUT_GROUPS } from '@/lib/shortcuts';

/** The "?" sheet listing every workspace keyboard shortcut. */
export default function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t('keys.title')} description={t('keys.desc')} size="md">
        <div className="space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.titleKey} aria-label={t(group.titleKey)}>
              <h3 className="mb-2 text-xs font-semibold text-ink-3">{t(group.titleKey)}</h3>
              <dl className="divide-y divide-line rounded-lg border border-line">
                {group.rows.map((row) => (
                  <div key={row.labelKey} className="flex items-center justify-between gap-4 px-3 py-2 text-sm">
                    <dt className="text-ink-1">{t(row.labelKey)}</dt>
                    <dd className="flex shrink-0 items-center gap-1">
                      {row.keys.map((k, i) => (
                        <React.Fragment key={k}>
                          {i > 0 && group.titleKey === 'keys.group_go' && (
                            <span className="text-[11px] text-ink-3">{t('keys.then')}</span>
                          )}
                          <Kbd>{k}</Kbd>
                        </React.Fragment>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
