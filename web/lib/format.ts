import { translate, translateCount, type UiLocale } from '@/lib/i18n/translations';
export const DHAKA_TZ = 'Asia/Dhaka';

export function todayDhakaIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DHAKA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function formatDhakaDate(isoDateOrTimestamp: string | null | undefined): string {
  if (!isoDateOrTimestamp) return '—';
  const normalized =
    isoDateOrTimestamp.length === 10
      ? `${isoDateOrTimestamp}T00:00:00Z`
      : isoDateOrTimestamp;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return isoDateOrTimestamp;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: DHAKA_TZ,
  }).format(parsed);
}

export function safeEpochMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function formatDhakaTime(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return '';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: DHAKA_TZ,
  }).format(parsed);
}

export function formatDhakaDateTime(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return '—';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;
  return `${formatDhakaDate(isoTimestamp)}, ${formatDhakaTime(isoTimestamp)} BST`;
}

export function formatRelativeDhakaTime(
  isoTimestamp: string | null | undefined,
  now: Date = new Date(),
  locale: UiLocale = 'en'
): string {
  if (!isoTimestamp) return '—';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;

  const diffMs = now.getTime() - parsed.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 45) return translate(locale, 'time.just_now');
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return translate(locale, 'time.minutes_ago', { count: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24 && todayDhakaIso(parsed) === todayDhakaIso(now)) {
    return `${translate(locale, 'time.hours_ago', { count: diffHr })} · ${formatDhakaTime(isoTimestamp)}`;
  }

  const todayIso = todayDhakaIso(now);
  const itemIso = todayDhakaIso(parsed);
  const dayDiff = Math.round(
    (Date.parse(`${todayIso}T00:00:00Z`) - Date.parse(`${itemIso}T00:00:00Z`)) / 86_400_000
  );

  if (dayDiff === 1) {
    return `${translate(locale, 'time.yesterday')} · ${formatDhakaTime(isoTimestamp)}`;
  }

  const shortDate = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: DHAKA_TZ,
  }).format(parsed);
  return `${shortDate} · ${formatDhakaTime(isoTimestamp)}`;
}

export type TimeBucket = 'Today' | 'Yesterday' | 'This Week' | 'Earlier';

export function getDhakaTimeBucket(
  isoTimestamp: string | null | undefined,
  now: Date = new Date()
): TimeBucket {
  if (!isoTimestamp) return 'Earlier';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return 'Earlier';
  const todayIso = todayDhakaIso(now);
  const itemIso = todayDhakaIso(parsed);
  const dayDiff = Math.round(
    (Date.parse(`${todayIso}T00:00:00Z`) - Date.parse(`${itemIso}T00:00:00Z`)) / 86_400_000
  );
  if (dayDiff <= 0) return 'Today';
  if (dayDiff === 1) return 'Yesterday';
  if (dayDiff <= 7) return 'This Week';
  return 'Earlier';
}

export function daysUntilDhaka(
  isoDate: string | null | undefined,
  now: Date = new Date()
): number | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const todayIso = todayDhakaIso(now);
  const start = Date.parse(`${todayIso}T00:00:00Z`);
  const end = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / 86_400_000);
}

export function formatMoney(
  amount: number | string | null | undefined,
  currency?: string | null
): string {
  if (amount === null || amount === undefined || amount === '') return '—';
  const n = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(n)) return '—';
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return currency ? `${currency} ${formatted}` : formatted;
}

export interface LcBalanceCalc {
  amount: number;
  tolPlus: number;
  used: number;
  remaining: number;
  maxWithTolerance: number;
  remainingWithTolerance: number;
  pctUsed: number;
  rowTone: 'red' | 'amber' | 'neutral';
}

export function computeLcBalance(params: {
  amount: number | null | undefined;
  tolPlus?: number | null;
  used: number | null | undefined;
  expiryDaysLeft?: number | null;
  latestShipmentDaysLeft?: number | null;
  status?: string | null;
}): LcBalanceCalc {
  const amount = Number(params.amount ?? 0);
  const tolPlus = Number(params.tolPlus ?? 0);
  const used = Number(params.used ?? 0);
  const remaining = round2(amount - used);
  const maxWithTolerance = round2(amount * (1 + tolPlus / 100));
  const remainingWithTolerance = round2(maxWithTolerance - used);
  const pctUsed = amount > 0 ? Math.min(150, Math.round((used / amount) * 1000) / 10) : 0;

  let rowTone: 'red' | 'amber' | 'neutral' = 'neutral';
  const isExpired =
    params.status === 'expired' ||
    (params.expiryDaysLeft !== null &&
      params.expiryDaysLeft !== undefined &&
      params.expiryDaysLeft < 0);

  if (isExpired || remainingWithTolerance < 0) {
    rowTone = 'red';
  } else if (
    (params.expiryDaysLeft !== null &&
      params.expiryDaysLeft !== undefined &&
      params.expiryDaysLeft <= 14) ||
    (params.latestShipmentDaysLeft !== null &&
      params.latestShipmentDaysLeft !== undefined &&
      params.latestShipmentDaysLeft <= 14) ||
    (amount > 0 && remaining < amount * 0.1)
  ) {
    rowTone = 'amber';
  }

  return {
    amount,
    tolPlus,
    used,
    remaining,
    maxWithTolerance,
    remainingWithTolerance,
    pctUsed,
    rowTone,
  };
}

export function computeBondBalance(allowedQty: number, used: number) {
  const remaining = Math.round((allowedQty - used) * 1000) / 1000;
  const pctUsed = allowedQty > 0 ? Math.min(150, Math.round((used / allowedQty) * 1000) / 10) : 0;
  return { allowedQty, used, remaining, pctUsed };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Plain-language countdown for a deadline: "Today", "1 day", "5 days", "2 days late", or "—". */
export function formatDaysLeft(days: number | null | undefined, locale: UiLocale = 'en'): string {
  if (days === null || days === undefined || !Number.isFinite(days)) return '—';
  if (days === 0) return translate(locale, 'time.today');
  if (days < 0) return translateCount(locale, 'time.days_late', Math.abs(days));
  return translateCount(locale, 'time.days', days);
}

/** Urgency tone for a deadline: overdue or ≤3 days is an error, ≤14 days a warning (IMPLEMENTATION.md §9.1, §10.1). */
export function deadlineTone(days: number | null | undefined): 'err' | 'warn' | 'neutral' {
  if (days === null || days === undefined || !Number.isFinite(days)) return 'neutral';
  if (days <= 3) return 'err';
  if (days <= 14) return 'warn';
  return 'neutral';
}

/**
 * Tone for a used-vs-limit balance (LC amount, UD quantity, plan quota):
 * over the tolerance ceiling (or the limit when there is none) → err; over the base limit or ≥ 90% used → warn.
 */
export function balanceTone(used: number, limit: number, toleranceLimit?: number): 'err' | 'warn' | 'brand' {
  const ceiling = toleranceLimit !== undefined && toleranceLimit > limit ? toleranceLimit : limit;
  if (used > ceiling) return 'err';
  if (used > limit || (limit > 0 && used / limit >= 0.9)) return 'warn';
  return 'brand';
}
