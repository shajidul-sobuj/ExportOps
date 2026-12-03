'use client';

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FileImage,
  Loader2,
  Maximize2,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FieldBox } from '@/lib/schemas/extraction';

interface PageViewerProps {
  documentId: string;
  pageCount: number;
  activeBox: FieldBox | null;
  activeFieldLabel?: string;
}

export default function PageViewer({
  documentId,
  pageCount,
  activeBox,
  activeFieldLabel,
}: PageViewerProps) {
  const totalPages = Math.max(1, pageCount);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (activeBox && activeBox.page >= 1 && activeBox.page <= totalPages) {
      setPage(activeBox.page);
    }
  }, [activeBox, totalPages]);

  useEffect(() => {
    let cancelled = false;
    async function fetchUrl() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/documents/${encodeURIComponent(documentId)}/signed-url?kind=page&n=${page}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const json = (await res.json()) as { url?: string };
          if (!cancelled && json.url) {
            setImageUrl(json.url);
            return;
          }
        }
        const origRes = await fetch(
          `/api/documents/${encodeURIComponent(documentId)}/signed-url?kind=original`,
          { cache: 'no-store' }
        );
        if (origRes.ok) {
          const origJson = (await origRes.json()) as { url?: string };
          if (!cancelled && origJson.url) {
            setImageUrl(origJson.url);
            return;
          }
        }
        if (!cancelled) {
          setImageUrl(null);
          setError('Preview unavailable for this page.');
        }
      } catch {
        if (!cancelled) {
          setImageUrl(null);
          setError('Could not load page preview.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchUrl();
    return () => {
      cancelled = true;
    };
  }, [documentId, page]);

  const showHighlight = activeBox && activeBox.page === page && rotation % 360 === 0;

  return (
    <div className="flex flex-col rounded-2xl border border-line-strong bg-surface-1 overflow-hidden h-[76vh]">
      <div className="px-3.5 py-2.5 border-b border-line bg-surface-2/85 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 mr-1">
            <FileImage className="w-3.5 h-3.5" />
          </span>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="p-1.5 rounded-lg border border-line bg-surface-1 text-ink-2 hover:text-ink-1 disabled:opacity-40 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 font-mono text-ink-2">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
            className="p-1.5 rounded-lg border border-line bg-surface-1 text-ink-2 hover:text-ink-1 disabled:opacity-40 transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {showHighlight && activeFieldLabel && (
          <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-400/15 border border-amber-400/35 text-amber-300 font-mono text-[11px]">
            <Crosshair className="w-3 h-3" />
            <span>{activeFieldLabel}</span>
          </span>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(50, z - 25))}
            aria-label="Zoom out"
            className="p-1.5 rounded-lg border border-line bg-surface-1 text-ink-2 hover:text-ink-1 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="w-11 text-center font-mono text-ink-2">{zoom}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(200, z + 25))}
            aria-label="Zoom in"
            className="p-1.5 rounded-lg border border-line bg-surface-1 text-ink-2 hover:text-ink-1 transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(100);
              setRotation(0);
            }}
            aria-label="Reset view"
            title="Reset zoom & rotation"
            className="p-1.5 rounded-lg border border-line bg-surface-1 text-ink-2 hover:text-ink-1 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            aria-label="Rotate page"
            title="Rotate 90°"
            className="p-1.5 rounded-lg border border-line bg-surface-1 text-ink-2 hover:text-ink-1 transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950/90 p-4 flex items-start justify-center">
        {loading ? (
          <div className="m-auto flex flex-col items-center gap-2 text-xs text-ink-3">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
            <span>Loading document page...</span>
          </div>
        ) : error || !imageUrl ? (
          <div className="m-auto text-center space-y-2 text-xs text-ink-3">
            <FileImage className="w-7 h-7 mx-auto opacity-50" />
            <p>{error ?? 'No preview available.'}</p>
          </div>
        ) : (
          <div
            className="relative inline-block origin-top transition-transform"
            style={{
              width: `${zoom}%`,
              maxWidth: 'none',
              transform: rotation ? `rotate(${rotation}deg)` : undefined,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={`Document page ${page}`}
              className="w-full h-auto rounded-lg shadow-2xl select-none ring-1 ring-white/10"
            />

            {showHighlight && activeBox && (
              <div
                aria-label={
                  activeFieldLabel ? `Highlighted ${activeFieldLabel}` : 'Field highlight'
                }
                className="pointer-events-none absolute border-2 border-amber-400 bg-amber-400/20 rounded-sm shadow-[0_0_0_2px_rgba(0,0,0,0.45),0_0_16px_rgba(251,191,36,0.4)] transition-all"
                style={{
                  left: `${activeBox.x * 100}%`,
                  top: `${activeBox.y * 100}%`,
                  width: `${Math.max(activeBox.w * 100, 1.5)}%`,
                  height: `${Math.max(activeBox.h * 100, 1.5)}%`,
                }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
