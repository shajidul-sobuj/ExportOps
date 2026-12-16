/**
 * Script for the landing hero console (components/public/landing/HeroCheckConsole.tsx).
 * Pure so the story stays consistent and testable: documents are read one by one, rule checks
 * stream in, R13 flags a quantity mismatch, it is fixed, and the Bank Pack becomes ready.
 */

export const HERO_DOCS = [
  { code: 'CI', name: 'Commercial Invoice', fields: 18 },
  { code: 'PL', name: 'Packing List', fields: 14 },
  { code: 'LC', name: 'Letter of Credit', fields: 21 },
  { code: 'BL', name: 'Bill of Lading', fields: 16 },
  { code: 'UD', name: 'Utilization Declaration', fields: 9 },
] as const;

export const HERO_RULES = [
  { id: 'R01', title: 'Currency matches the LC', fails: false },
  { id: 'R02', title: 'Amount within LC limit (+5%)', fails: false },
  { id: 'R11', title: 'Ports match the LC', fails: false },
  { id: 'R13', title: 'Quantity: invoice vs packing list', fails: true },
  { id: 'R19', title: 'Packing list totals', fails: false },
  { id: 'R24', title: 'B/L on-board date', fails: false },
  { id: 'R28', title: 'UD validity and LC match', fails: false },
] as const;

/** What is read from each document (same order as HERO_DOCS); revealed two at a time while reading. */
export const HERO_FIELDS: ReadonlyArray<ReadonlyArray<{ label: string; value: string; mono?: boolean }>> = [
  [
    { label: 'Invoice No.', value: 'INV-2026-0412', mono: true },
    { label: 'Amount', value: '121,520.00 USD', mono: true },
    { label: 'Quantity', value: '12,400 pcs', mono: true },
    { label: 'Buyer', value: 'Nordwind Retail GmbH' },
  ],
  [
    { label: 'Packing list No.', value: 'PL-2026-0412', mono: true },
    { label: 'Cartons', value: '620 ctn', mono: true },
    { label: 'Quantity', value: '12,040 pcs', mono: true },
    { label: 'Gross weight', value: '7,820 kg', mono: true },
  ],
  [
    { label: 'LC No.', value: 'LC-2026-0457', mono: true },
    { label: 'Amount', value: '126,000.00 USD', mono: true },
    { label: 'Beneficiary', value: 'Rahman Apparels Ltd' },
    { label: 'Expiry', value: '2026-09-30', mono: true },
  ],
  [
    { label: 'B/L No.', value: 'CTG-HAM-70418', mono: true },
    { label: 'Port of loading', value: 'Chattogram' },
    { label: 'Port of discharge', value: 'Hamburg' },
    { label: 'On board', value: '2026-08-14', mono: true },
  ],
  [
    { label: 'UD No.', value: 'UD-2026-1183', mono: true },
    { label: 'LC No.', value: 'LC-2026-0457', mono: true },
    { label: 'Valid until', value: '2026-10-15', mono: true },
    { label: 'Exporter', value: 'Rahman Apparels Ltd' },
  ],
];

export type QtyStatus = 'pending' | 'comparing' | 'mismatch' | 'matched';

export type DocState = 'queued' | 'reading' | 'done';
export type HeroPhase = 'reading' | 'checking' | 'error' | 'ready';

const STEPS_PER_DOC = 2;
const RULES_START = HERO_DOCS.length * STEPS_PER_DOC; // 10
const FAIL_INDEX = HERO_RULES.findIndex((r) => r.fails);
const FLAG_STEP = RULES_START + HERO_RULES.length - 1; // 16: all 7 rules done, R13 flagged
const FIX_STEP = FLAG_STEP + 4; // 20: R13 fixed and Bank Pack ready on the exact same beat

export const HERO_TIMELINE = {
  rulesStart: RULES_START,
  errorStep: RULES_START + FAIL_INDEX,
  flagStep: FLAG_STEP,
  fixStep: FIX_STEP,
  /** First step of the finished state; also what the server and reduced motion render. */
  end: FIX_STEP,
  /** Last step before the loop restarts (the finished state is held for a few beats). */
  loop: FIX_STEP + 6,
} as const;

/** Unit price used for the LC utilisation figure (USD per piece). */
const UNIT_PRICE = 9.8;
const QTY_WRONG = 12_400;
const QTY_RIGHT = 12_040;

export function heroFrame(step: number) {
  const s = Math.max(0, Math.min(step, HERO_TIMELINE.loop));
  const docState: DocState[] = HERO_DOCS.map((_, i) => {
    const start = i * STEPS_PER_DOC;
    if (s < start) return 'queued';
    if (s < start + STEPS_PER_DOC) return 'reading';
    return 'done';
  });
  const docsDone = docState.filter((d) => d === 'done').length;
  const rulesShown = Math.max(0, Math.min(HERO_RULES.length, s - RULES_START + 1));
  const fixed = s >= HERO_TIMELINE.fixStep;
  const packReady = s >= HERO_TIMELINE.end;
  const errorVisible = rulesShown > FAIL_INDEX && !fixed;

  let phase: HeroPhase = 'reading';
  if (packReady) phase = 'ready';
  else if (errorVisible) phase = 'error';
  else if (s >= RULES_START) phase = 'checking';

  const lcUsed =
    s < RULES_START ? 0 : Math.round((fixed ? QTY_RIGHT : QTY_WRONG) * UNIT_PRICE);

  const activeDoc = docState.indexOf('reading');
  const fieldsShown = activeDoc < 0 ? 0 : ((s - activeDoc * STEPS_PER_DOC) + 1) * 2;
  const qty: QtyStatus = fixed
    ? 'matched'
    : rulesShown > FAIL_INDEX
      ? 'mismatch'
      : s >= RULES_START
        ? 'comparing'
        : 'pending';

  return { docState, docsDone, rulesShown, fixed, packReady, phase, lcUsed, activeDoc, fieldsShown, qty };
}

/** Phases the hero console lets a visitor jump to. */
export const HERO_PHASES = [
  { key: 'read', label: 'Read', step: 0 },
  { key: 'check', label: 'Check', step: HERO_TIMELINE.rulesStart },
  { key: 'flag', label: 'Flag', step: HERO_TIMELINE.flagStep },
  { key: 'pack', label: 'Bank Pack', step: HERO_TIMELINE.end },
] as const;

/** Index of the last phase whose step is at or before the (clamped) step. */
export function heroPhaseIndex(step: number): number {
  const s = Math.max(0, Math.min(step, HERO_TIMELINE.loop));
  let idx = 0;
  HERO_PHASES.forEach((p, i) => {
    if (p.step <= s) idx = i;
  });
  return idx;
}
