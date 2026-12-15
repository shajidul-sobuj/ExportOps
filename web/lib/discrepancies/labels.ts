const DOC_PREFIX: Record<string, string> = {
  invoice: 'Invoice',
  packing_list: 'Packing list',
  lc: 'LC',
  letter_of_credit: 'LC',
  bl: 'Bill of lading',
  bill_of_lading: 'Bill of lading',
  ud: 'UD',
  utilization_declaration: 'UD',
  shipment: 'Shipment',
  bond: 'Bond',
};

/**
 * Turn a rule engine field path such as `invoice.total_amount (cumulative)` into
 * plain language: `Invoice · total amount (cumulative)`.
 */
export function humanizeFindingField(field: string | null | undefined, fallback = 'Value'): string {
  if (!field || !field.trim()) return fallback;
  const raw = field.trim();
  const dot = raw.indexOf('.');
  const head = dot > 0 ? raw.slice(0, dot) : '';
  const prefix = DOC_PREFIX[head.toLowerCase()];
  const rest = (prefix ? raw.slice(dot + 1) : raw).replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  const body = rest.replace(/^lc\b/i, 'LC').replace(/\bpo\b/gi, 'PO').replace(/\bcbm\b/gi, 'CBM').replace(/\bkg\b/gi, 'kg');
  return prefix ? `${prefix} · ${body}` : body.charAt(0).toUpperCase() + body.slice(1);
}

/** True when the text contains Bengali script (U+0980–U+09FF). */
export function hasBengali(text: string | null | undefined): boolean {
  return !!text && /[ঀ-৿]/.test(text);
}
