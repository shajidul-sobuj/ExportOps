import { b, FPS as LANDING_FPS, sceneDuration } from '../landing/timeline';

export const FPS = LANDING_FPS;

export type DeskSceneKey =
  | 'intro'
  | 'S2Kinetic'
  | 'S3Reads'
  | 'S4Mismatch'
  | 'S5Rules'
  | 'S6Ledger'
  | 'S9Outro';

export interface DeskChapter {
  readonly id: string;
  readonly scene: DeskSceneKey;
  /** Frames the landing scene plays before holding its last frame (0 for intro). */
  readonly playFrames: number;
  /** Optional starting frame offset into the landing scene (used to skip S9Outro's flash). */
  readonly sceneStartOffset?: number;
  /** Hold duration in seconds after playback finishes (or total duration for intro). */
  readonly holdSec: number;
  /** Step indicator shown in the caption band (e.g. '1 / 5'), or null for intro/outro. */
  readonly step: string | null;
  readonly en: string;
  readonly bn: string;
}

/**
 * S9Outro has a 6-frame white inversion flash at frames 0..5 and fades to 0 over beats 7..8.
 * Skipping the first 6 frames avoids flashing on a public loop, and stopping at beat 7 holds
 * S9Outro at full opacity before DeskLoop's own 45-frame fade to canvas.
 */
const S9_START_OFFSET = 6;
const S9_PLAY_FRAMES = sceneDuration('S9Outro') - b(1) - S9_START_OFFSET;

export const DESK_CHAPTERS: readonly DeskChapter[] = [
  {
    id: 'intro',
    scene: 'intro',
    playFrames: 0,
    holdSec: 4.5,
    step: null,
    en: 'AI control tower for export documents',
    bn: 'রপ্তানি ডকুমেন্টের এআই কন্ট্রোল টাওয়ার',
  },
  {
    id: 'c1',
    scene: 'S2Kinetic',
    playFrames: sceneDuration('S2Kinetic'),
    holdSec: 1.5,
    step: '1 / 5',
    en: 'Five documents. One mismatch can hold your LC payment.',
    bn: '৫টি ডকুমেন্ট। একটি অমিলেই আটকে যেতে পারে এলসি পেমেন্ট।',
  },
  {
    id: 'c2',
    scene: 'S3Reads',
    playFrames: sceneDuration('S3Reads'),
    holdSec: 2.5,
    step: '2 / 5',
    en: 'AI reads English and Bangla. You confirm every field.',
    bn: 'এআই পড়ে ইংরেজি ও বাংলা। প্রতিটি ফিল্ড আপনি নিশ্চিত করেন।',
  },
  {
    id: 'c3',
    scene: 'S4Mismatch',
    playFrames: sceneDuration('S4Mismatch'),
    holdSec: 2.5,
    step: '3 / 5',
    en: 'Cross-document rules catch mismatches before the bank does.',
    bn: 'ব্যাংকের আগেই ডকুমেন্টের অমিল ধরে ফেলে রুল ইঞ্জিন।',
  },
  {
    id: 'c4',
    scene: 'S5Rules',
    playFrames: sceneDuration('S5Rules'),
    holdSec: 2.5,
    step: '4 / 5',
    en: '28 rules re-check everything after each fix.',
    bn: 'প্রতিটি সংশোধনের পর ২৮টি রুল আবার সব যাচাই করে।',
  },
  {
    id: 'c5',
    scene: 'S6Ledger',
    playFrames: sceneDuration('S6Ledger'),
    holdSec: 2.5,
    step: '5 / 5',
    en: 'LC, UD and bond balances tracked. Bank Pack in one click.',
    bn: 'এলসি, ইউডি ও বন্ড ব্যালেন্স ট্র্যাক হয়। এক ক্লিকে ব্যাংক প্যাক।',
  },
  {
    id: 'outro',
    scene: 'S9Outro',
    playFrames: S9_PLAY_FRAMES,
    sceneStartOffset: S9_START_OFFSET,
    holdSec: 3,
    step: null,
    en: 'Ask us for a live demo — right here.',
    bn: 'লাইভ ডেমো দেখতে আমাদের বলুন — এখানেই।',
  },
] as const;

export function deskHoldFrames(chapter: DeskChapter): number {
  return Math.round(chapter.holdSec * FPS);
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
    acc += deskDuration(i);
  }
  return acc;
}

export const DESK_TOTAL_FRAMES = DESK_CHAPTERS.reduce(
  (sum, _chapter, idx) => sum + deskDuration(idx),
  0,
);
