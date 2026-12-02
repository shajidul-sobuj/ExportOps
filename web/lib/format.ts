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
