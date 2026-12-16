import { describe, expect, it } from 'vitest';
import { formatPlaybackTime } from '@/components/public/landing/VideoHero';

describe('VideoHero playback time formatting', () => {
  it('formats seconds as m:ss with zero-padded seconds', () => {
    expect(formatPlaybackTime(0)).toBe('0:00');
    expect(formatPlaybackTime(4.9)).toBe('0:04');
    expect(formatPlaybackTime(15)).toBe('0:15');
    expect(formatPlaybackTime(75.2)).toBe('1:15');
  });

  it('safely handles negative or non-finite values', () => {
    expect(formatPlaybackTime(-3)).toBe('0:00');
    expect(formatPlaybackTime(Number.NaN)).toBe('0:00');
    expect(formatPlaybackTime(Number.POSITIVE_INFINITY)).toBe('0:00');
  });
});
