import { b, sceneDuration } from '../landing/timeline';

export const DESK_FPS = 30;
export const TRANSITION_FRAMES = 18;
export const STAGE_OVERLAP = 12;
export const OUTRO_FADE_FRAMES = 20;

export type DeskSceneKey =
  | 'intro'
  | 'S2Kinetic'
  | 'S3Reads'
  | 'S4Mismatch'
  | 'S5Rules'
  | 'S6Ledger'
  | 'S9Outro';

export interface TitleSpan {
  readonly t: string;
  readonly accent?: boolean;
}

export interface IntroRollWord {
  readonly text: string;
  readonly bnTag?: string;
}

export const INTRO_COPY = {
  typewriterLine: '> 5 documents · 28 rules · 2 languages',
  rollWords: [
    { text: 'Invoice.' },
    { text: 'Packing List.' },
    { text: 'LC.' },
    { text: 'B/L.' },
    { text: 'UD.', bnTag: 'ইউডি' },
  ] as readonly IntroRollWord[],
  rollSummaryRow: 'INVOICE · PL · LC · B/L · UD',
  wordmarkLead: 'Export',
  wordmarkAccent: 'Ops',
  principleLead: 'AI reads.',
  principleSecond: 'Rules judge.',
  principleAccent: 'You decide.',
  bn: 'এআই পড়ে। রুল যাচাই করে। সিদ্ধান্ত আপনার।',
} as const;

export interface DeskChapter {
  readonly id: string;
  readonly scene: DeskSceneKey;
  /** Frames the landing scene plays before holding its last frame (0 for intro). */
  readonly playFrames: number;
  /** Optional starting frame offset into the landing scene (skips S9Outro's flash). */
  readonly sceneStartOffset?: number;
  /** Hold duration in seconds at DESK_FPS after playback finishes (or total duration for intro). */
  readonly holdSec: number;
  /** Mono kicker shown above the title (null for outro). */
  readonly kicker: string | null;
  /** Editorial title with optional Instrument Serif italic brand-green accent runs. */
  readonly title: readonly TitleSpan[];
  /** Bangla line (for intro/chapters) or Bangla pill copy (for outro). */
  readonly bn: string;
  /** Optional English pill copy for outro. */
  readonly pillEn?: string;
  /** 0-based index among the 5 feature chapters, or null for intro/outro. */
  readonly chapterIndex: number | null;
}

/**
 * S9Outro has a 6-frame white inversion flash at frames 0..5 and fades to 0 over beats 7..8.
 * Starting at frame 6 skips the flash; stopping at beat 7 holds S9Outro at full opacity
 * before DeskLoop's own 20-frame fade to plain canvas.
 */
const S9_START_OFFSET = 6;
const S9_PLAY_FRAMES = sceneDuration('S9Outro') - b(1) - S9_START_OFFSET;

export const DESK_CHAPTERS: readonly DeskChapter[] = [
  {
    id: 'intro',
    scene: 'intro',
    playFrames: 0,
    holdSec: 10,
    kicker: `${INTRO_COPY.wordmarkLead}${INTRO_COPY.wordmarkAccent}`,
    title: [
      { t: `${INTRO_COPY.principleLead} ${INTRO_COPY.principleSecond} ` },
      { t: INTRO_COPY.principleAccent, accent: true },
    ],
    bn: INTRO_COPY.bn,
    chapterIndex: null,
  },
  {
    id: 'c1',
    scene: 'S2Kinetic',
    playFrames: sceneDuration('S2Kinetic'),
    holdSec: 2,
    kicker: '01 — The problem',
    title: [
      { t: 'Five documents. ' },
      { t: 'One answer.', accent: true },
    ],
    bn: '৫টি ডকুমেন্ট, একটিই উত্তর।',
    chapterIndex: 0,
  },
  {
    id: 'c2',
    scene: 'S3Reads',
    playFrames: sceneDuration('S3Reads'),
    holdSec: 2.5,
    kicker: '02 — Extraction',
    title: [
      { t: 'AI ' },
      { t: 'reads.', accent: true },
    ],
    bn: 'ইংরেজি ও বাংলা — প্রতিটি ফিল্ড আপনি নিশ্চিত করেন।',
    chapterIndex: 1,
  },
  {
    id: 'c3',
    scene: 'S4Mismatch',
    playFrames: sceneDuration('S4Mismatch'),
    holdSec: 2.5,
    kicker: '03 — Cross-check',
    title: [
      { t: 'Rules ' },
      { t: 'judge.', accent: true },
    ],
    bn: 'ব্যাংকের আগেই অমিল ধরা পড়ে।',
    chapterIndex: 2,
  },
  {
    id: 'c4',
    scene: 'S5Rules',
    playFrames: sceneDuration('S5Rules'),
    holdSec: 2.5,
    kicker: '04 — Fix',
    title: [
      { t: 'Fix once. ' },
      { t: 'Re-check all 28.', accent: true },
    ],
    bn: 'একবার ঠিক করুন, ২৮টি রুল আবার যাচাই হয়।',
    chapterIndex: 3,
  },
  {
    id: 'c5',
    scene: 'S6Ledger',
    playFrames: sceneDuration('S6Ledger'),
    holdSec: 2.5,
    kicker: '05 — Balances',
    title: [
      { t: 'LC, UD, bond. ' },
      { t: 'Always current.', accent: true },
    ],
    bn: 'এলসি, ইউডি ও বন্ড ব্যালেন্স সবসময় হালনাগাদ। এক ক্লিকে ব্যাংক প্যাক।',
    chapterIndex: 4,
  },
  {
    id: 'outro',
    scene: 'S9Outro',
    playFrames: S9_PLAY_FRAMES,
    sceneStartOffset: S9_START_OFFSET,
    holdSec: 4,
    kicker: null,
    title: [],
    pillEn: 'Ask us for a live demo — right here.',
    bn: 'লাইভ ডেমো দেখতে আমাদের বলুন — এখানেই।',
    chapterIndex: null,
  },
] as const;

export const FEATURE_CHAPTER_COUNT = DESK_CHAPTERS.filter(
  (c) => c.chapterIndex !== null,
).length;

export function deskHoldFrames(chapter: DeskChapter): number {
  return Math.round(chapter.holdSec * DESK_FPS);
}

export function deskDuration(index: number): number {
  const chapter = DESK_CHAPTERS[index];
  if (!chapter) {
    throw new Error(`Invalid desk chapter index: ${index}`);
  }
  return chapter.playFrames + deskHoldFrames(chapter);
}

export function deskStart(index: number): number {
  if (index < 0 || index >= DESK_CHAPTERS.length) {
    throw new Error(`Invalid desk chapter index: ${index}`);
  }
  let acc = 0;
  for (let i = 0; i < index; i += 1) {
    acc += deskDuration(i) - STAGE_OVERLAP;
  }
  return acc;
}

export const DESK_TOTAL_FRAMES =
  deskStart(DESK_CHAPTERS.length - 1) + deskDuration(DESK_CHAPTERS.length - 1);
