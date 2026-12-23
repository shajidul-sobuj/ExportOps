/**
 * Prevent spreadsheet formula injection in CSV exports (Section 15.1).
 * Always double-quotes every cell (escaping embedded quotes) and neutralises
 * formula triggers after leading whitespace/newlines as well as leading tab/CR.
 */
export function sanitizeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[\s]*[=+\-@]/.test(str) || /^[\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replaceAll('"', '""')}"`;
}
