import { describe, expect, it } from 'vitest';
import { HERO_DOCS, HERO_RULES, HERO_TIMELINE, heroFrame } from '@/lib/landing/hero-timeline';

describe('landing hero timeline', () => {
  it('starts with every document queued and no checks', () => {
    const f = heroFrame(0);
    expect(f.docState[0]).toBe('reading');
    expect(f.docState.slice(1).every((d) => d === 'queued')).toBe(true);
    expect(f.rulesShown).toBe(0);
    expect(f.phase).toBe('reading');
    expect(f.lcUsed).toBe(0);
  });

  it('reads all documents before any rule runs', () => {
    const f = heroFrame(HERO_TIMELINE.rulesStart);
    expect(f.docsDone).toBe(HERO_DOCS.length);
    expect(f.rulesShown).toBe(1);
    expect(f.phase).toBe('checking');
  });

  it('flags the quantity mismatch and the LC figure follows the wrong quantity', () => {
    const f = heroFrame(HERO_TIMELINE.errorStep);
    expect(HERO_RULES[f.rulesShown - 1].fails).toBe(true);
    expect(f.phase).toBe('error');
    expect(f.lcUsed).toBe(121_520);
    expect(f.packReady).toBe(false);
  });

  it('ends ready for the bank with the corrected figure, within the LC tolerance', () => {
    const f = heroFrame(HERO_TIMELINE.end);
    expect(f.fixed).toBe(true);
    expect(f.packReady).toBe(true);
    expect(f.phase).toBe('ready');
    expect(f.rulesShown).toBe(HERO_RULES.length);
    expect(f.lcUsed).toBe(117_992);
    expect(f.lcUsed).toBeLessThanOrEqual(126_000);
  });

  it('clamps out-of-range steps', () => {
    expect(heroFrame(-5)).toEqual(heroFrame(0));
    expect(heroFrame(999)).toEqual(heroFrame(HERO_TIMELINE.loop));
  });
});
