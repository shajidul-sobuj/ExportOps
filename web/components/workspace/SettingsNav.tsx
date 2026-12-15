'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/components/domain/LanguageContext';
import type { MessageKey } from '@/lib/i18n/translations';

const SECTIONS: { id: string; label: MessageKey }[] = [
  { id: 'profile', label: 'settings.sec_profile' },
  { id: 'alerts', label: 'settings.sec_alerts' },
  { id: 'plan', label: 'settings.sec_plan' },
  { id: 'team', label: 'settings.sec_team' },
  { id: 'data', label: 'settings.sec_data' },
];

/** Settings section links: a sticky list on desktop, a scrolling chip row on phones; highlights the section in view. */
export default function SettingsNav({ canManageData = true }: { canManageData?: boolean }) {
  const sections = canManageData ? SECTIONS : SECTIONS.filter((s) => s.id !== 'data');
  const { t } = useLanguage();
  const [active, setActive] = useState('profile');

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => Boolean(el));
    if (els.length === 0 || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-80px 0px -60% 0px' }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // sections is derived from a prop that does not change during the page's life
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageData]);

  return (
    <nav aria-label={t('settings.nav')} className="lg:sticky lg:top-20 lg:self-start">
      <ul className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
        {sections.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? 'true' : undefined}
              onClick={() => setActive(s.id)}
              className={cn(
                'block rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40',
                active === s.id ? 'bg-brand-soft/60 font-medium text-ink-1 dark:bg-brand-soft/30' : 'text-ink-2 hover:bg-surface-2 hover:text-ink-1'
              )}
            >
              {t(s.label)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
