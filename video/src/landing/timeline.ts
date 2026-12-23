export const FPS = 60;
export const BPM = 121;

/**
 * Swap to 'landing-music.mp3' (or .wav) when the owner-supplied track arrives,
 * and adjust BPM / MUSIC_OFFSET_SEC if needed. Every animation uses b(n).
 */
export const MUSIC_FILE = 'landing-music.mp3';
export const MUSIC_OFFSET_SEC = 9.444;

/** Frames for `n` beats (fractional allowed). At 121 BPM & 60 fps, 1 beat ≈ 29.75 frames. */
export const b = (n: number): number => Math.round(n * (60 / BPM) * FPS);

export const SCENES = [
  { id: 'S1Logo', beats: 6 },
  { id: 'S2Kinetic', beats: 6 },
  { id: 'S3Reads', beats: 8 },
  { id: 'S4Mismatch', beats: 10 },
  { id: 'S5Rules', beats: 10 },
  { id: 'S6Ledger', beats: 10 },
  { id: 'S7Numbers', beats: 4 },
  { id: 'S8Strobe', beats: 2 },
  { id: 'S9Outro', beats: 8 },
] as const;

export type SceneId = (typeof SCENES)[number]['id'];

export function sceneStart(id: SceneId): number {
  let accBeats = 0;
  for (const scene of SCENES) {
    if (scene.id === id) {
      return b(accBeats);
    }
    accBeats += scene.beats;
  }
  throw new Error(`Unknown scene id: ${id}`);
}

export function sceneDuration(id: SceneId): number {
  const scene = SCENES.find((s) => s.id === id);
  if (!scene) {
    throw new Error(`Unknown scene id: ${id}`);
  }
  return b(scene.beats);
}

export const TOTAL_BEATS = SCENES.reduce((sum, s) => sum + s.beats, 0);
export const TOTAL_FRAMES = b(TOTAL_BEATS);
