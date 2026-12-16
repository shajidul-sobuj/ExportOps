import { describe, expect, it } from 'vitest';
import { RULE_IDS } from '@/lib/discrepancies/rule-catalogue';
import { RULE_TITLES, ruleHelpKeys } from '@/lib/discrepancies/rule-help';
import { UI_STRINGS } from '@/lib/i18n/translations';

describe('"Why this rule?" help', () => {
  it('covers every rule in the catalogue with a title, reason and fix in EN and বাংলা', () => {
    for (const id of RULE_IDS) {
      expect(RULE_TITLES[id], id).toBeTruthy();
      const keys = ruleHelpKeys(id);
      expect(keys, id).not.toBeNull();
      for (const key of [keys!.why, keys!.fix]) {
        expect(UI_STRINGS.en[key], key).toBeTruthy();
        expect(UI_STRINGS.bn[key], key).toMatch(/[ঀ-৿]/);
      }
    }
    expect(Object.keys(RULE_TITLES).sort()).toEqual([...RULE_IDS].sort());
  });

  it('returns null for unknown rule ids instead of a missing key', () => {
    expect(ruleHelpKeys('R99')).toBeNull();
    expect(ruleHelpKeys('')).toBeNull();
  });
});
