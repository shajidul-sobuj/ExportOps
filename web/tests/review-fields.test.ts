import { describe, expect, it } from 'vitest';
import { buildSections, FIELD_SPECS } from '@/lib/documents/review-fields';

describe('Review Studio field sections', () => {
  for (const [docType, specs] of Object.entries(FIELD_SPECS)) {
    it(`places every ${docType} field in exactly one named section`, () => {
      const sections = buildSections(docType, specs);
      const keys = sections.flatMap((s) => s.specs.map((f) => f.key));
      expect(keys.sort()).toEqual(specs.map((s) => s.key).sort());
      expect(sections.some((s) => s.id === 'other')).toBe(false);
    });
  }

  it('falls back to one "Fields" section for an unknown document type', () => {
    const sections = buildSections('other_doc', [{ key: 'x', label: 'X', kind: 'text' }]);
    expect(sections).toEqual([{ id: 'other', title: 'Fields', specs: [{ key: 'x', label: 'X', kind: 'text' }] }]);
  });
});
