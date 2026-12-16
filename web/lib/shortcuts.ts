import type { MessageKey } from '@/lib/i18n/translations';

/**
 * Workspace keyboard shortcuts. Single-key shortcuts never fire while the
 * user is typing; "g" then a letter navigates (within GO_TIMEOUT_MS).
 */
export const GO_TIMEOUT_MS = 1200;

export const GO_TARGETS: Record<string, string> = {
  d: '/dashboard',
  s: '/shipments',
  o: '/documents',
  b: '/bonds',
  n: '/notifications',
  p: '/ports',
  r: '/research',
  ',': '/settings',
};

export interface ShortcutRow {
  keys: string[];
  labelKey: MessageKey;
}

export const SHORTCUT_GROUPS: Array<{ titleKey: MessageKey; rows: ShortcutRow[] }> = [
  {
    titleKey: 'keys.group_general',
    rows: [
      { keys: ['Ctrl', 'K'], labelKey: 'keys.search' },
      { keys: ['?'], labelKey: 'keys.sheet' },
      { keys: ['C'], labelKey: 'keys.new_shipment' },
      { keys: ['Esc'], labelKey: 'keys.close' },
    ],
  },
  {
    titleKey: 'keys.group_go',
    rows: [
      { keys: ['G', 'D'], labelKey: 'nav.dashboard' },
      { keys: ['G', 'S'], labelKey: 'nav.shipments' },
      { keys: ['G', 'O'], labelKey: 'nav.documents' },
      { keys: ['G', 'B'], labelKey: 'nav.bonds' },
      { keys: ['G', 'N'], labelKey: 'nav.notifications' },
      { keys: ['G', 'P'], labelKey: 'nav.ports' },
      { keys: ['G', 'R'], labelKey: 'nav.research' },
      { keys: ['G', ','], labelKey: 'nav.settings' },
    ],
  },
  {
    titleKey: 'keys.group_review',
    rows: [
      { keys: ['Ctrl', 'S'], labelKey: 'keys.save_draft' },
      { keys: ['Ctrl', 'Enter'], labelKey: 'keys.confirm' },
    ],
  },
];

/** True when a key press belongs to a text field, so single-key shortcuts must not fire. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') return false;
  const el = target as HTMLElement;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true;
}

export type ShortcutAction =
  | { type: 'sheet' }
  | { type: 'new-shipment' }
  | { type: 'go'; href: string }
  | { type: 'arm-go' }
  | null;

/**
 * Decide what a plain key press does. `goArmedAt` is when "g" was pressed (or null).
 * Modifier combinations (Ctrl K etc.) are handled elsewhere and return null here.
 */
export function resolveShortcut(
  e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; target: EventTarget | null },
  goArmedAt: number | null,
  now: number
): ShortcutAction {
  if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (goArmedAt !== null && now - goArmedAt <= GO_TIMEOUT_MS) {
    const href = GO_TARGETS[key];
    return href ? { type: 'go', href } : null;
  }
  if (key === '?') return { type: 'sheet' };
  if (key === 'g') return { type: 'arm-go' };
  if (key === 'c') return { type: 'new-shipment' };
  return null;
}
