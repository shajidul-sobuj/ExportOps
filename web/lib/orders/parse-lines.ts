import type { OrderLine } from '@/lib/orders/build-docs';

/** Column order when the pasted block has no header row. */
export const LINE_COLUMNS = [
  'style_number', 'color', 'size', 'hs_code', 'quantity', 'unit_price',
  'pcs_per_carton', 'net_kg_per_carton', 'gross_kg_per_carton',
] as const;
type Column = (typeof LINE_COLUMNS)[number];

const HEADER_NAMES: Record<Column, RegExp> = {
  style_number: /^(style|style no|style number|article)$/,
  color: /^colou?r$/,
  size: /^size$/,
  hs_code: /^(hs|hs code)$/,
  quantity: /^(qty|quantity|pcs|quantity pcs)$/,
  unit_price: /^(price|unit price|fob|fob price)$/,
  pcs_per_carton: /^(pcs per carton|pcs ctn|pcs carton|pack)$/,
  net_kg_per_carton: /^(net kg per carton|net kg|net weight|nw|n w)$/,
  gross_kg_per_carton: /^(gross kg per carton|gross kg|gross weight|gw|g w)$/,
};
const REQUIRED: Column[] = ['style_number', 'quantity', 'unit_price'];

/** Split CSV (quotes supported) or Excel's tab-separated clipboard text into cells. */
function toCells(text: string): string[][] {
  const sep = text.includes('\t') ? '\t' : text.includes(';') && !text.includes(',') ? ';' : ',';
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
    } else if (ch === sep) {
      rows[rows.length - 1].push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      rows[rows.length - 1].push(cell.trim());
      cell = '';
      rows.push([]);
    } else if (ch !== '\r') cell += ch;
  }
  rows[rows.length - 1].push(cell.trim());
  return rows.filter((r) => r.some((c) => c !== ''));
}

/** Plain numbers with optional thousands commas. Anything else (12,5 or "abc") is refused, not guessed. */
function toNumber(raw: string): number | null {
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) return Number(raw.replaceAll(',', ''));
  return /^\d+(\.\d+)?$/.test(raw) ? Number(raw) : null;
}

export function parseOrderLines(text: string): { lines: OrderLine[]; errors: string[] } {
  const rows = toCells(text);
  if (rows.length === 0) return { lines: [], errors: [] };

  const names = rows[0].map((c) => c.toLowerCase().replace(/[^a-z]+/g, ' ').trim());
  const mapped = names.map((n) => LINE_COLUMNS.find((col) => HEADER_NAMES[col].test(n)) ?? null);
  const hasHeader = mapped.filter(Boolean).length >= 2;
  const columns: (Column | null)[] = hasHeader ? mapped : [...LINE_COLUMNS];
  const missing = REQUIRED.filter((c) => !columns.includes(c));
  if (missing.length > 0) return { lines: [], errors: [`Missing column: ${missing.join(', ')}`] };

  const lines: OrderLine[] = [];
  const errors: string[] = [];
  rows.slice(hasHeader ? 1 : 0).forEach((cells, i) => {
    const rowNo = i + 1 + (hasHeader ? 1 : 0);
    const get = (c: Column) => cells[columns.indexOf(c)] ?? '';
    const bad: string[] = [];
    const num = (c: Column, opts: { required?: boolean; whole?: boolean } = {}): number | null => {
      const raw = get(c);
      if (raw === '' && !opts.required) return null;
      const n = toNumber(raw);
      if (n === null || (opts.whole && !Number.isInteger(n))) bad.push(c);
      return n;
    };
    const quantity = num('quantity', { required: true, whole: true });
    const unit_price = num('unit_price', { required: true });
    const line: OrderLine = {
      style_number: get('style_number'),
      color: get('color') || null,
      size: get('size') || null,
      hs_code: get('hs_code') || null,
      quantity: quantity ?? 0,
      unit_price: unit_price ?? 0,
      pcs_per_carton: num('pcs_per_carton', { whole: true }),
      net_kg_per_carton: num('net_kg_per_carton'),
      gross_kg_per_carton: num('gross_kg_per_carton'),
    };
    if (!line.style_number) bad.push('style_number');
    if (line.quantity <= 0 && !bad.includes('quantity')) bad.push('quantity');
    if (bad.length > 0) errors.push(`Row ${rowNo}: check ${bad.join(', ')}`);
    else lines.push(line);
  });
  return { lines, errors };
}
