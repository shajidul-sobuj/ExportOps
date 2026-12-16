import { describe, expect, it } from 'vitest';
import {
  HERO_DOCS,
  HERO_FIELDS,
  HERO_PHASES,
  HERO_RULES,
  HERO_TIMELINE,
  heroFrame,
  heroPhaseIndex,
} from '@/lib/landing/hero-timeline';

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

  it('maps each phase step to its own phase index', () => {
    HERO_PHASES.forEach((p, i) => expect(heroPhaseIndex(p.step)).toBe(i));
  });

  it('shows the flagged state at the Flag step and the ready state at the Bank Pack step', () => {
    const flag = heroFrame(HERO_PHASES[2].step);
    expect(flag.phase).toBe('error');
    expect(flag.rulesShown).toBe(HERO_RULES.length);
    expect(heroFrame(HERO_PHASES[3].step).phase).toBe('ready');
  });

  it('keeps steps between boundaries in the earlier phase', () => {
    expect(heroPhaseIndex(HERO_PHASES[1].step - 1)).toBe(0);
    expect(heroPhaseIndex(HERO_PHASES[2].step - 1)).toBe(1);
    expect(heroPhaseIndex(HERO_PHASES[3].step - 1)).toBe(2);
  });

  it('maps the loop tail to the last phase', () => {
    expect(heroPhaseIndex(HERO_TIMELINE.loop)).toBe(3);
  });

  it('reveals extracted fields for the document being read, then none once reading ends', () => {
    expect(HERO_FIELDS).toHaveLength(HERO_DOCS.length);
    const a = heroFrame(0);
    expect([a.activeDoc, a.fieldsShown]).toEqual([0, 2]);
    const b = heroFrame(1);
    expect([b.activeDoc, b.fieldsShown]).toEqual([0, 4]);
    const c = heroFrame(5);
    expect([c.activeDoc, c.fieldsShown]).toEqual([2, 4]);
    expect(heroFrame(HERO_TIMELINE.rulesStart).activeDoc).toBe(-1);
    HERO_FIELDS.forEach((f) => expect(f).toHaveLength(4));
  });

  it('keeps every Flag-phase step in error state and every Bank-Pack step in ready state', () => {
    for (let s = HERO_PHASES[2].step; s < HERO_PHASES[3].step; s++) {
      const f = heroFrame(s);
      expect(heroPhaseIndex(s)).toBe(2);
      expect(f.phase).toBe('error');
      expect(f.fixed).toBe(false);
      expect(f.packReady).toBe(false);
    }
    for (let s = HERO_PHASES[3].step; s <= HERO_TIMELINE.loop; s++) {
      const f = heroFrame(s);
      expect(heroPhaseIndex(s)).toBe(3);
      expect(f.phase).toBe('ready');
      expect(f.fixed).toBe(true);
      expect(f.packReady).toBe(true);
    }
  });

  it('tracks the quantity comparison from pending to mismatch to matched', () => {
    expect(heroFrame(0).qty).toBe('pending');
    expect(heroFrame(HERO_TIMELINE.rulesStart).qty).toBe('comparing');
    expect(heroFrame(HERO_TIMELINE.errorStep).qty).toBe('mismatch');
    expect(heroFrame(HERO_TIMELINE.end).qty).toBe('matched');
  });
});
