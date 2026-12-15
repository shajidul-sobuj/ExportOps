import { describe, expect, it } from 'vitest';
import { balanceTone, deadlineTone, formatDaysLeft } from '@/lib/format';

describe('formatDaysLeft', () => {
  it('formats today, future, singular and overdue values', () => {
    expect(formatDaysLeft(0)).toBe('Today');
    expect(formatDaysLeft(1)).toBe('1 day');
    expect(formatDaysLeft(12)).toBe('12 days');
    expect(formatDaysLeft(-1)).toBe('1 day late');
    expect(formatDaysLeft(-4)).toBe('4 days late');
  });
  it('returns a dash when there is no date', () => {
    expect(formatDaysLeft(null)).toBe('—');
    expect(formatDaysLeft(undefined)).toBe('—');
  });
});

describe('deadlineTone', () => {
  it('maps overdue and ≤3 days to error, ≤14 days to warning, else neutral', () => {
    expect(deadlineTone(-2)).toBe('err');
    expect(deadlineTone(3)).toBe('err');
    expect(deadlineTone(4)).toBe('warn');
    expect(deadlineTone(14)).toBe('warn');
    expect(deadlineTone(15)).toBe('neutral');
    expect(deadlineTone(null)).toBe('neutral');
  });
});

describe('balanceTone', () => {
  it('is brand while comfortably under the limit', () => {
    expect(balanceTone(50, 100)).toBe('brand');
  });
  it('warns at 90% of the limit or inside the tolerance band', () => {
    expect(balanceTone(90, 100)).toBe('warn');
    expect(balanceTone(103, 100, 105)).toBe('warn');
  });
  it('errors past the tolerance ceiling, or past the limit when there is no tolerance', () => {
    expect(balanceTone(106, 100, 105)).toBe('err');
    expect(balanceTone(101, 100)).toBe('err');
  });
});
