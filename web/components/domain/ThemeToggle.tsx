'use client';

import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('exportops-theme', next ? 'dark' : 'light');
    } catch {
      // Non-fatal
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex items-center justify-center p-2 rounded-lg border border-line bg-surface-2 hover:bg-surface-1 text-ink-2 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 ${className}`}
    >
      {mounted && dark ? (
        <Sun className="w-4 h-4 text-warn" />
      ) : (
        <Moon className="w-4 h-4 text-ink-2" />
      )}
    </button>
  );
}
