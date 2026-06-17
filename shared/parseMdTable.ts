// shared/parseMdTable.ts
// Generic markdown table → typed row array.
// Used by parseWiring.ts (wiring.md → Netlist) and Intern 2's components.md parser.
// Only understands GFM pipe tables — no fancy extensions.

export type MdRow = Record<string, string>;

/**
 * Parse a GFM markdown pipe table into an array of row objects.
 * Keys are normalised column headers (trimmed, lowercased, spaces→underscores).
 * Values are trimmed cell strings. Separator rows (---|---) are skipped.
 *
 * @param markdown - Raw markdown string. May contain non-table lines (headings,
 *   blank lines) — they are silently ignored.
 * @returns Array of row objects. Empty array if no valid table is found.
 *
 * @example
 * const rows = parseMdTable(`
 * | From Instance | From Pin | To Instance | To Pin |
 * |---|---|---|---|
 * | esp32_1 | GPIO13 | esc_1 | SIG |
 * `);
 * // rows[0] → { from_instance: 'esp32_1', from_pin: 'GPIO13', to_instance: 'esc_1', to_pin: 'SIG' }
 */
export function parseMdTable(markdown: string): MdRow[] {
  const lines = markdown
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.startsWith('|') && l.endsWith('|'));

  if (lines.length < 2) return [];

  // First pipe-line is the header row
  const headers = splitRow(lines[0]).map(normaliseHeader);

  if (headers.length === 0) return [];

  const rows: MdRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = splitRow(lines[i]);

    // Skip separator rows like |---|---|
    if (cells.every(c => /^-+$/.test(c))) continue;

    const row: MdRow = {};
    headers.forEach((header, idx) => {
      row[header] = cells[idx]?.trim() ?? '';
    });
    rows.push(row);
  }

  return rows;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Split a pipe-delimited row string into cell strings, stripping outer pipes. */
function splitRow(line: string): string[] {
  // Strip leading and trailing pipe, then split on remaining pipes
  return line
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(cell => cell.trim());
}

/** "From Instance" → "from_instance" */
function normaliseHeader(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '_');
}