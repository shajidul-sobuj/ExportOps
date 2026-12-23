'use client';
import { useLanguage } from '@/components/domain/LanguageContext';

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Crosshair, ExternalLink, FileImage, Maximize2, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { FieldBox } from '@/lib/schemas/extraction';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/feedback';
import { cn } from '@/lib/utils';

interface PageViewerProps {
  documentId: string;
  pageCount: number;
  activeBox: FieldBox | null;
  activeFieldLabel?: string;
  className?: string;
}

type Preview =
  | { kind: 'image'; url: string; originalUrl: string | null }
  | { kind: 'pdf'; url: string }
  | { kind: 'none'; message: string; originalUrl: string | null };

/** True when a (signed) URL points at a PDF rather than a page image. */
export function isPdfUrl(url: string): boolean {
  if (url.startsWith('data:')) return url.startsWith('data:application/pdf');
  const path = url.split(/[?#]/)[0] ?? '';
  return path.toLowerCase().endsWith('.pdf');
}

async function fetchSignedUrl(documentId: string, query: string): Promise<string | null> {
  try {
    const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/signed-url?${query}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = (await res.json()) as { url?: string };
    return json.url ?? null;
  } catch {
    return null;
  }
}

/**
 * Review Studio page viewer (IMPLEMENTATION.md §7.3): page switcher, zoom, rotate and the
 * field highlight from field_boxes. Page images are preferred; when only the original PDF exists the
 * viewer embeds it (no highlights, no error, per §12.8 for pipelines without boxes).
 */
export default function PageViewer({ documentId, pageCount, activeBox, activeFieldLabel, className }: PageViewerProps) {
  const { t } = useLanguage();
  const totalPages = Math.max(1, pageCount);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [preview, setPreview] = useState<Preview | null>(null);

  useEffect(() => {
    if (activeBox && activeBox.page >= 1 && activeBox.page <= totalPages) {
      setPage(activeBox.page);
    }
  }, [activeBox, totalPages]);

  useEffect(() => {
    let cancelled = false;
    setPreview(null);
    void (async () => {
      const pageUrl = await fetchSignedUrl(documentId, `kind=page&n=${page}`);
      const originalUrl = await fetchSignedUrl(documentId, 'kind=original');
      if (cancelled) return;
      const candidate = pageUrl ?? originalUrl;
      if (!candidate) {
        setPreview({ kind: 'none', message: t('viewer.unavailable'), originalUrl: null });
      } else if (isPdfUrl(candidate)) {
        setPreview({ kind: 'pdf', url: candidate });
      } else {
        setPreview({ kind: 'image', url: candidate, originalUrl });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [documentId, page]);

  function handleImageError() {
    setPreview((prev) => {
      if (!prev || prev.kind !== 'image') return prev;
      if (prev.originalUrl && prev.originalUrl !== prev.url) {
        return isPdfUrl(prev.originalUrl)
          ? { kind: 'pdf', url: prev.originalUrl }
          : { kind: 'image', url: prev.originalUrl, originalUrl: null };
      }
      return { kind: 'none', message: t('viewer.cannot_display'), originalUrl: prev.url };
    });
  }

  const isImage = preview?.kind === 'image';
  const showHighlight = isImage && activeBox && activeBox.page === page && rotation % 360 === 0;

  return (
    <div className={cn('flex min-h-[420px] flex-col overflow-hidden rounded-xl border border-line bg-surface-1', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2 text-xs">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label={t('viewer.prev_page')}>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <span className="px-1 tabular-nums text-ink-2">
            {t('viewer.page_of', { page, total: totalPages })}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label={t('viewer.next_page')}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {showHighlight && activeFieldLabel && (
          <span className="inline-flex max-w-[220px] items-center gap-1.5 rounded-md border border-warn-solid/35 bg-warn-solid/15 px-2 py-0.5 font-medium text-warn">
            <Crosshair className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{activeFieldLabel}</span>
            {activeBox && Number.isFinite(activeBox.score) && activeBox.score > 0 && (
              <span className="shrink-0 font-mono text-[11px] tabular-nums opacity-90">
                {Math.round(activeBox.score)}%
              </span>
            )}
          </span>
        )}

        {isImage ? (
          <div className="flex items-center gap-0.5">
            <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => Math.max(50, z - 25))} aria-label={t('viewer.zoom_out')}>
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </Button>
            <span className="w-10 text-center tabular-nums text-ink-2">{zoom}%</span>
            <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => Math.min(200, z + 25))} aria-label={t('viewer.zoom_in')}>
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setZoom(100);
                setRotation(0);
              }}
              aria-label={t('viewer.reset')}
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={() => setRotation((r) => (r + 90) % 360)} aria-label={t('viewer.rotate')}>
              <RotateCw className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ) : preview?.kind === 'pdf' ? (
          <a
            href={preview.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
          >
            {t('viewer.open_original')}
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        ) : null}
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label={t('viewer.region')}
        className="flex flex-1 items-start justify-center overflow-auto overscroll-contain bg-surface-2 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus/40"
      >
        {preview === null ? (
          <div className="w-full max-w-md space-y-3" role="status" aria-busy="true" aria-label={t('viewer.loading')}>
            <Skeleton className="h-6 w-2/3 bg-line" />
            <Skeleton className="h-[360px] w-full bg-line" />
          </div>
        ) : preview.kind === 'none' ? (
          <div className="m-auto max-w-xs space-y-2 text-center text-sm text-ink-3">
            <FileImage className="mx-auto h-8 w-8" aria-hidden="true" />
            <p>{preview.message}</p>
            {preview.originalUrl && (
              <a href={preview.originalUrl} target="_blank" rel="noreferrer" className="font-medium text-brand hover:underline">
                {t('viewer.open_original_file')}
              </a>
            )}
          </div>
        ) : preview.kind === 'pdf' ? (
          <iframe
            src={`${preview.url}#page=${page}&view=FitH`}
            title={t('viewer.page_title', { page })}
            className="h-full min-h-[600px] w-full rounded-md border border-line bg-white"
          />
        ) : (
          <div
            className="relative inline-block origin-top transition-transform"
            style={{ width: `${zoom}%`, maxWidth: 'none', transform: rotation ? `rotate(${rotation}deg)` : undefined }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview.url}
              alt={t('viewer.page_title', { page })}
              onError={handleImageError}
              className="h-auto w-full select-none rounded-md border border-line bg-white shadow-sm"
            />
            {showHighlight && activeBox && (
              <div
                aria-label={activeFieldLabel ? t('viewer.highlighted', { field: activeFieldLabel }) : t('viewer.highlight')}
                className="pointer-events-none absolute rounded-sm border-2 border-warn-solid bg-warn-solid/20 transition-[left,top,width,height,opacity]"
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
