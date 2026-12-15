'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Anchor,
  ArrowRight,
  Clock,
  Compass,
  Globe2,
  MapPin,
  Navigation,
  PackagePlus,
  Search,
  Ship,
  Waves,
} from 'lucide-react';
import ExportRouteMap from '@/components/workspace/ExportRouteMap';
import { useLanguage } from '@/components/domain/LanguageContext';
import {
  buildMaritimeCorridor,
  DEFAULT_DEST_PORT,
  DEFAULT_ORIGIN_PORT,
  formatCoordinates,
  PORT_REGIONS,
  searchWorldPorts,
  WORLD_PORTS,
  type PortRegion,
  type WorldPort,
} from '@/lib/ports';

export interface ActivePortShipmentSummary {
  locode: string;
  count: number;
}

export default function WorldPortsExplorer({
  activeShipmentLocodes = [],
}: {
  activeShipmentLocodes?: ActivePortShipmentSummary[];
}) {
  const { t } = useLanguage();
  const [originLocode, setOriginLocode] = useState<string>(DEFAULT_ORIGIN_PORT.locode);
  const [destLocode, setDestLocode] = useState<string>(DEFAULT_DEST_PORT.locode);
  const [selectedPort, setSelectedPort] = useState<WorldPort>(DEFAULT_DEST_PORT);
  const [regionFilter, setRegionFilter] = useState<PortRegion | 'All'>('All');
  const [query, setQuery] = useState<string>('');

  const activeCountByLocode = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of activeShipmentLocodes) {
      map.set(item.locode.toUpperCase(), item.count);
    }
    return map;
  }, [activeShipmentLocodes]);

  const originPort = useMemo(
    () => WORLD_PORTS.find((p) => p.locode === originLocode) ?? DEFAULT_ORIGIN_PORT,
    [originLocode]
  );

  const destPort = useMemo(
    () => WORLD_PORTS.find((p) => p.locode === destLocode) ?? DEFAULT_DEST_PORT,
    [destLocode]
  );

  const corridor = useMemo(
    () => buildMaritimeCorridor(originPort, destPort),
    [originPort, destPort]
  );

  const filteredPorts = useMemo(
    () => searchWorldPorts(query, regionFilter),
    [query, regionFilter]
  );

  const bdGatewayCount = useMemo(
    () => WORLD_PORTS.filter((p) => p.countryCode === 'BD').length,
    []
  );

  const highlightedLocodes = useMemo(
    () => activeShipmentLocodes.map((a) => a.locode),
    [activeShipmentLocodes]
  );

  return (
    <div className="space-y-6">
      {/* Top Header & Global Port KPI Strip */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-soft/40 dark:bg-brand-soft/30 border border-[#165144]/20 flex items-center justify-center text-brand shrink-0">
            <Globe2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold font-display text-ink-1">
                {t('ports.title')}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-2 border border-line text-[11px] font-mono text-ink-2">
                {t('ports.count', { ports: WORLD_PORTS.length, regions: PORT_REGIONS.length })}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-ink-3 mt-0.5">
              {t('ports.subtitle')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-surface-1 border border-line text-xs font-mono text-ink-2">
            <strong className="text-brand">{bdGatewayCount}</strong> {t('ports.bd_gateways')}
          </span>
          <Link
            href={`/shipments/new?pol=${encodeURIComponent(originPort.locode)}&pod=${encodeURIComponent(destPort.locode)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-xs px-4 py-2 transition-colors shadow-sm"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{t('ports.create_on_route')}</span>
          </Link>
        </div>
      </div>

      {/* Interactive Sea-Lane Route Planner Bar */}
      <div className="rounded-2xl bg-surface-1 border border-line p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-4 space-y-1">
          <label
            htmlFor="port-origin-select"
            className="text-[11px] font-semibold uppercase tracking-wider text-ink-3 block"
          >
            {t('ports.origin')}
          </label>
          <select
            id="port-origin-select"
            value={originLocode}
            onChange={(e) => {
              setOriginLocode(e.target.value);
              const found = WORLD_PORTS.find((p) => p.locode === e.target.value);
              if (found) setSelectedPort(found);
            }}
            className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-xs text-ink-1 font-medium focus:outline-none focus:ring-2 focus:ring-[#165144]/30"
          >
            {WORLD_PORTS.map((p) => (
              <option key={`o-${p.locode}`} value={p.locode}>
                {p.locode} — {p.name} ({p.country})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4 space-y-1">
          <label
            htmlFor="port-dest-select"
            className="text-[11px] font-semibold uppercase tracking-wider text-ink-3 block"
          >
            {t('ports.dest')}
          </label>
          <select
            id="port-dest-select"
            value={destLocode}
            onChange={(e) => {
              setDestLocode(e.target.value);
              const found = WORLD_PORTS.find((p) => p.locode === e.target.value);
              if (found) setSelectedPort(found);
            }}
            className="w-full rounded-xl bg-surface-2 border border-line-strong px-3 py-2 text-xs text-ink-1 font-medium focus:outline-none focus:ring-2 focus:ring-[#165144]/30"
          >
            {WORLD_PORTS.map((p) => (
              <option key={`d-${p.locode}`} value={p.locode}>
                {p.locode} — {p.name} ({p.country})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4 rounded-xl bg-surface-2/80 border border-line px-3.5 py-2 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider text-ink-3 truncate">
              {corridor.corridorName}
            </div>
            <div className="text-xs font-bold font-mono text-ink-1 mt-0.5">
              {corridor.seaDistanceNm.toLocaleString()} nm{' '}
              <span className="text-ink-3 font-normal">
                ({corridor.seaDistanceKm.toLocaleString()} km)
              </span>
            </div>
          </div>
          <span className="px-2 py-1 rounded-lg bg-brand-soft/40 dark:bg-brand-soft/30 text-brand font-mono text-[11px] font-semibold shrink-0">
            {destPort.transitFromCgp}
          </span>
        </div>
      </div>

      {/* Main Split: Interactive World Ports Globe (Left 8) + Port Intelligence Inspector (Right 4) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-3 min-w-0">
          {/* Region Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {(['All', ...PORT_REGIONS] as const).map((reg) => {
              const active = regionFilter === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                    active
                      ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0b1612] shadow-sm'
                      : 'bg-surface-1 border border-line text-ink-3 hover:text-ink-1'
                  }`}
                >
                  {reg === 'All' ? t('ports.all') : reg}
                </button>
              );
            })}
          </div>

          <ExportRouteMap
            portOfLoading={originPort.locode}
            portOfDischarge={destPort.locode}
            status="ready_to_ship"
            openErrors={0}
            reference={`${originPort.code} → ${destPort.code}`}
            regionFilter={regionFilter}
            highlightedLocodes={highlightedLocodes}
            selectedPortLocode={selectedPort.locode}
            onSelectPort={(port) => setSelectedPort(port)}
            showBuiltInPortCard={false}
            heightClass="h-[310px] sm:h-[420px]"
          />
        </div>

        {/* Dedicated Right Port Intelligence Inspector */}
        <div className="xl:col-span-4 rounded-2xl bg-surface-1 border border-line p-5 space-y-5">
          <div className="space-y-2 border-b border-line pb-4">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#165144] text-[#D2E3AA] font-mono text-xs font-bold tracking-wide">
                  {selectedPort.locode}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-line text-[11px] font-medium text-ink-2">
                  {selectedPort.kind}
                </span>
              </div>
              {activeCountByLocode.get(selectedPort.locode) ? (
                <span className="px-2 py-0.5 rounded-full bg-[#41B784]/15 text-brand font-mono text-[10px] font-bold">
                  {t('ports.active', { count: activeCountByLocode.get(selectedPort.locode) ?? 0 })}
                </span>
              ) : null}
            </div>

            <h2 className="text-lg font-bold font-display text-ink-1 leading-snug pt-1">
              {selectedPort.name}
            </h2>
            <div className="flex items-center gap-1.5 text-xs text-ink-3">
              <MapPin className="w-3.5 h-3.5 text-brand shrink-0" />
              <span>
                {selectedPort.city}, {selectedPort.country} · {selectedPort.region}
              </span>
            </div>
          </div>

          {/* 6 Structured Maritime Spec Cards */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-surface-2/70 border border-line p-3 space-y-0.5">
              <div className="text-[10px] text-ink-3 flex items-center gap-1">
                <Compass className="w-3 h-3" />
                <span>{t('ports.location')}</span>
              </div>
              <div className="font-mono font-bold text-ink-1">
                {formatCoordinates(selectedPort.lat, selectedPort.lon)}
              </div>
            </div>

            <div className="rounded-xl bg-surface-2/70 border border-line p-3 space-y-0.5">
              <div className="text-[10px] text-ink-3 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>{t('ports.transit')}</span>
              </div>
              <div className="font-mono font-bold text-brand">
                {selectedPort.transitFromCgp}
              </div>
            </div>

            <div className="rounded-xl bg-surface-2/70 border border-line p-3 space-y-0.5">
              <div className="text-[10px] text-ink-3 flex items-center gap-1">
                <Waves className="w-3 h-3" />
                <span>{t('ports.draft')}</span>
              </div>
              <div className="font-mono font-bold text-ink-1">
                {selectedPort.maxDraftM > 0 ? `${selectedPort.maxDraftM.toFixed(1)} m` : 'ICD / Air'}
              </div>
            </div>

            <div className="rounded-xl bg-surface-2/70 border border-line p-3 space-y-0.5">
              <div className="text-[10px] text-ink-3 flex items-center gap-1">
                <Ship className="w-3 h-3" />
                <span>{t('ports.scale')}</span>
              </div>
              <div className="font-mono font-bold text-ink-1 truncate">
                {selectedPort.throughputTier}
              </div>
            </div>

            <div className="col-span-2 rounded-xl bg-surface-2/70 border border-line p-3 space-y-0.5">
              <div className="text-[10px] text-ink-3 flex items-center gap-1">
                <Navigation className="w-3 h-3" />
                <span>{t('ports.hub_tz')}</span>
              </div>
              <div className="text-xs font-semibold text-ink-1">
                {selectedPort.transshipmentHub}{' '}
                <span className="font-mono text-[11px] font-normal text-ink-3">
                  · {selectedPort.timezone}
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs text-ink-2 leading-relaxed">{selectedPort.notes}</p>

          {/* Direct Port Actions */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOriginLocode(selectedPort.locode)}
              className="rounded-xl border border-line-strong bg-surface-2 hover:bg-surface-1 px-3 py-2 text-xs font-semibold text-ink-1 transition-colors"
            >
              {t('ports.set_origin')}
            </button>
            <button
              type="button"
              onClick={() => setDestLocode(selectedPort.locode)}
              className="rounded-xl bg-brand hover:bg-brand-hover text-brand-fg px-3 py-2 text-xs font-semibold transition-colors"
            >
              {t('ports.plot_dest')}
            </button>
          </div>
        </div>
      </div>

      {/* Searchable Global UN/LOCODE Directory Table */}
      <div className="rounded-2xl bg-surface-1 border border-line overflow-hidden">
        <div className="p-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Anchor className="w-4 h-4 text-brand" />
            <h2 className="text-sm font-bold font-display text-ink-1">
              {t('ports.directory')}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-line font-mono text-[11px] text-ink-2">
              {t('ports.shown', { count: filteredPorts.length })}
            </span>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('ports.search_ph')}
              className="w-full rounded-xl bg-surface-2 border border-line pl-9 pr-3 py-2 text-xs text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10 bg-surface-2 text-[11px] uppercase tracking-[0.05em] text-ink-3 border-b border-line">
              <tr>
                <th className="text-left px-4 py-3 font-medium">UN/LOCODE</th>
                <th className="text-left px-4 py-3 font-medium">{t('ports.col_port')}</th>
                <th className="text-left px-4 py-3 font-medium">{t('ports.col_region')}</th>
                <th className="text-left px-4 py-3 font-medium">{t('ports.col_coords')}</th>
                <th className="text-left px-4 py-3 font-medium">{t('ports.col_draft')}</th>
                <th className="text-left px-4 py-3 font-medium">{t('ports.transit')}</th>
                <th className="text-right px-4 py-3 font-medium">{t('ports.col_map')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredPorts.map((port) => {
                const isSelected = selectedPort.locode === port.locode;
                return (
                  <tr
                    key={port.locode}
                    onClick={() => setSelectedPort(port)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-brand-soft/40 dark:bg-brand-soft/30'
                        : 'hover:bg-surface-2/60'
                    }`}
                  >
                    <td className="px-4 py-3 font-mono font-bold text-brand whitespace-nowrap">
                      {port.locode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink-1">{port.name}</div>
                      <div className="text-[11px] text-ink-3">
                        {port.city}, {port.country}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-2 whitespace-nowrap">{port.region}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-2 whitespace-nowrap">
                      {formatCoordinates(port.lat, port.lon)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-2 whitespace-nowrap">
                      {port.maxDraftM > 0 ? `${port.maxDraftM.toFixed(1)}m` : 'ICD'} ·{' '}
                      {port.throughputTier}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-1 whitespace-nowrap">
                      {port.transitFromCgp}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPort(port);
                          if (port.countryCode === 'BD') {
                            setOriginLocode(port.locode);
                          } else {
                            setDestLocode(port.locode);
                          }
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
                      >
                        <span>{t('ports.plot')}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
