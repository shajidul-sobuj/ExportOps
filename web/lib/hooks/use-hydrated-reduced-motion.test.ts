import { describe, expect, it } from 'vitest';
import { getReducedMotionServerSnapshot } from './use-hydrated-reduced-motion';

describe('use-hydrated-reduced-motion', () => {
  it('server snapshot is false so hydration matches SSR', () => {
    expect(getReducedMotionServerSnapshot()).toBe(false);
  });
});
