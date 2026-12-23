import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
  /** 'dark' forces the dark-stage palette regardless of the html theme (landing). */
  tone?: 'auto' | 'dark';
}

const SIZE_MAP = {
  sm: { box: 'w-8 h-8 rounded-lg', svg: 'w-4 h-4', title: 'text-sm' },
  md: { box: 'w-9 h-9 rounded-xl', svg: 'w-5 h-5', title: 'text-base' },
  lg: { box: 'w-11 h-11 rounded-xl', svg: 'w-6 h-6', title: 'text-lg' },
} as const;

/**
 * Unified ExportOps brand mark: precision shipping container + compliance shield check.
 */
export default function BrandLogo({
  size = 'md',
  showWordmark = true,
  subtitle,
  className = '',
  tone = 'auto',
}: BrandLogoProps) {
  const cfg = SIZE_MAP[size];
  const dark = tone === 'dark';

  return (
    <span className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      <span
        className={`${cfg.box} shrink-0 relative flex items-center justify-center shadow-sm ${dark ? 'bg-[#1e6a59] border border-[#41b784]/40' : 'bg-[#165144] border border-[#165144] dark:bg-[#1e6a59] dark:border-[#41b784]/40'}`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={`${cfg.svg} text-[#D2E3AA]`}
        >
          {/* Outer hexagonal trade-container frame */}
          <path
            d="M12 2.75L20 7.25V16.75L12 21.25L4 16.75V7.25L12 2.75Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
            className="opacity-90"
          />
          {/* Subtle top container facet */}
          <path
            d="M4.5 7.6L12 11.8L19.5 7.6"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="opacity-45"
          />
          {/* Verification check mark */}
          <path
            d="M8.75 13.6L11 15.85L15.75 10.6"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      {showWordmark && (
        <span className="min-w-0 flex flex-col">
          <span
            className={`${cfg.title} font-bold font-display tracking-tight text-ink-1 leading-tight truncate`}
          >
            Export<span className={dark ? 'text-[#41B784]' : 'text-[#165144] dark:text-[#41B784]'}>Ops</span>
          </span>
          {subtitle && (
            <span className="text-[11px] text-ink-3 leading-tight truncate mt-0.5">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
