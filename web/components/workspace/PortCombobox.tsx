'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, MapPin } from 'lucide-react';
import { searchWorldPorts, type WorldPort } from '@/lib/ports';

export default function PortCombobox({
  id,
  label,
  value,
  onChange,
  placeholder,
  isOrigin = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  isOrigin?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const suggestions = useMemo<WorldPort[]>(() => {
    const q = value.trim();
    const matches = searchWorldPorts(q);
    if (!q && isOrigin) {
      // Prioritize Bangladesh origin ports first when origin input is empty
      return [...matches].sort((a, b) => {
        if (a.countryCode === 'BD' && b.countryCode !== 'BD') return -1;
        if (b.countryCode === 'BD' && a.countryCode !== 'BD') return 1;
        return 0;
      });
    }
    return matches;
  }, [value, isOrigin]);

  const Icon = isOrigin ? Anchor : MapPin;

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor={id} className="block text-xs font-medium text-ink-2 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <Icon className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-autocomplete="list"
          value={value}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full rounded-xl bg-surface-2 border border-line-strong pl-10 pr-3.5 py-2.5 text-sm text-ink-1 placeholder:text-ink-3/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
        />
      </div>

      {open && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 max-h-60 overflow-y-auto overscroll-contain rounded-xl bg-surface-1 border border-line-strong shadow-xl p-1 space-y-0.5">
          {suggestions.slice(0, 12).map((port) => (
            <button
              key={port.locode}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(`${port.city}, ${port.country}`);
                setOpen(false);
              }}
              className="w-full text-left rounded-lg px-2.5 py-2 hover:bg-surface-2 flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink-1 truncate">
                  {port.name}
                </div>
                <div className="text-[11px] text-ink-3 truncate">
                  {port.city}, {port.country} · {port.region}
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="px-1.5 py-0.5 rounded bg-brand-soft/40 dark:bg-brand-soft/30 text-brand font-mono text-[10px] font-bold">
                  {port.locode}
                </span>
                <div className="text-[10px] font-mono tabular-nums text-ink-3 mt-0.5">
                  {port.transitFromCgp}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
