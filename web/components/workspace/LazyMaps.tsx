'use client';

import dynamic from 'next/dynamic';

/**
 * The route map and vessel view pull in d3-geo and the world atlas (~100 kB+).
 * They sit behind a view toggle or tab, so load them only when shown.
 */
function MapPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="dark-stage h-[280px] sm:h-[360px] w-full animate-pulse rounded-2xl border border-white/10 bg-[#0b1612]"
    />
  );
}

export const LazyExportRouteMap = dynamic(() => import('@/components/workspace/ExportRouteMap'), {
  ssr: false,
  loading: MapPlaceholder,
});

export const LazyVesselTelemetryView = dynamic(
  () => import('@/components/workspace/VesselTelemetryView'),
  { ssr: false, loading: MapPlaceholder }
);
