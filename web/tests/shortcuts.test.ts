import { describe, expect, it } from 'vitest';
import { GO_TARGETS, GO_TIMEOUT_MS, SHORTCUT_GROUPS, isTypingTarget, resolveShortcut } from '@/lib/shortcuts';
import { UI_STRINGS } from '@/lib/i18n/translations';

const key = (k: string, extra: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; target: unknown }> = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  target: null as EventTarget | null,
  ...extra,
}) as Parameters<typeof resolveShortcut>[0];

const input = { tagName: 'INPUT', isContentEditable: false } as unknown as EventTarget;

describe('workspace keyboard shortcuts', () => {
  it('opens the sheet on ?, arms go on g, new shipment on c', () => {
    expect(resolveShortcut(key('?'), null, 0)).toEqual({ type: 'sheet' });
    expect(resolveShortcut(key('g'), null, 0)).toEqual({ type: 'arm-go' });
    expect(resolveShortcut(key('C'), null, 0)).toEqual({ type: 'new-shipment' });
  });

  it('navigates with g then a letter, only within the timeout', () => {
    expect(resolveShortcut(key('s'), 1000, 1000 + GO_TIMEOUT_MS)).toEqual({ type: 'go', href: '/shipments' });
    expect(resolveShortcut(key('s'), 1000, 1001 + GO_TIMEOUT_MS)).toBeNull();
    expect(resolveShortcut(key('z'), 1000, 1100)).toBeNull();
  });

  it('never fires while typing or with modifier keys', () => {
    expect(isTypingTarget(input)).toBe(true);
    expect(resolveShortcut(key('c', { target: input }), null, 0)).toBeNull();
    expect(resolveShortcut(key('?', { ctrlKey: true }), null, 0)).toBeNull();
    expect(resolveShortcut(key('g', { metaKey: true }), null, 0)).toBeNull();
  });

  it('documents every go target and labels every row in both languages', () => {
    const goRows = SHORTCUT_GROUPS.find((g) => g.titleKey === 'keys.group_go')!.rows;
    expect(goRows.map((r) => r.keys[1].toLowerCase()).sort()).toEqual(Object.keys(GO_TARGETS).sort());
    for (const group of SHORTCUT_GROUPS) {
      for (const k of [group.titleKey, ...group.rows.map((r) => r.labelKey)]) {
        expect(UI_STRINGS.en[k], k).toBeTruthy();
        expect(UI_STRINGS.bn[k], k).toBeTruthy();
      }
    }
  });
});
