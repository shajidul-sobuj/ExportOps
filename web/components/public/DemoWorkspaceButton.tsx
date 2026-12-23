'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, PlayCircle } from 'lucide-react';

const DEMO_EMAIL = 'demo@exportops.app';
const DEMO_PASSWORD = 'ExportOps2026!';

export interface DemoWorkspaceButtonProps {
  variant?: 'hero' | 'dark-stage' | 'landing';
  label?: string;
  showIcon?: boolean;
  className?: string;
  wrapperClassName?: string;
}

export default function DemoWorkspaceButton({
  variant = 'hero',
  label = 'Open Demo Workspace',
  showIcon = true,
  className,
  wrapperClassName = 'inline-flex flex-col items-center gap-1.5',
}: DemoWorkspaceButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStartDemo() {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: { code?: string; message?: string };
      };

      if (res.ok && json.ok) {
        router.push('/dashboard');
        router.refresh();
        return;
      }

      if (res.status === 403 || json.error?.code === 'demo_disabled') {
        router.push('/login?next=%2Fdashboard&demo=1');
        return;
      }

      setError(json.error?.message ?? 'Could not launch the demo workspace. Please try again.');
    } catch {
      setError('Network error while starting the demo workspace. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const baseClass =
    variant === 'landing'
      ? 'inline-flex items-center justify-center gap-2.5 rounded-xl border border-line-strong hover:border-brand bg-transparent text-ink-1 font-medium text-base px-[26px] py-4 transition-colors disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas'
      : variant === 'dark-stage'
        ? 'inline-flex items-center justify-center gap-2 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/25 text-white font-medium text-sm px-6 py-3 transition-colors disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#051d20]'
        : 'inline-flex items-center justify-center gap-2 rounded-full bg-surface-1 hover:bg-surface-2 border border-line-strong text-ink-1 font-medium text-sm px-6 py-3 transition-colors disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/45 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1';

  return (
    <div className={wrapperClassName}>
      <button
        type="button"
        onClick={handleStartDemo}
        disabled={loading}
        aria-busy={loading}
        className={className ? `${baseClass} ${className}` : baseClass}
      >
        {showIcon &&
          (loading ? (
            <Loader2
              className={`w-4 h-4 animate-spin ${variant === 'dark-stage' ? 'text-[#D2E3AA]' : 'text-brand'}`}
              aria-hidden="true"
            />
          ) : (
            <PlayCircle
              className={`w-4 h-4 ${variant === 'dark-stage' ? 'text-[#D2E3AA]' : 'text-brand'}`}
              aria-hidden="true"
            />
          ))}
        <span>{loading ? 'Opening demo…' : label}</span>
      </button>
      {error && (
        <p
          role="alert"
          className={`text-xs ${variant === 'dark-stage' ? 'text-[#FCA5A5]' : 'text-err'}`}
        >
          {error}
        </p>
      )}
    </div>
  );
}
