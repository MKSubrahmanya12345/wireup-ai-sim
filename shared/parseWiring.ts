// shared/parseWiring.ts
// Parses a wiring.md file into a typed Netlist.
// wiring.md format (GFM pipe table, required columns):
//
//   | From Instance | From Pin | To Instance | To Pin |
//   |---|---|---|---|
//   | esp32_1 | GPIO13 | esc_1 | SIG |
//
// Column headers are case-insensitive and space/underscore-flexible.
// Any row with a missing or empty required cell is rejected loudly — no silent half-entries.

import { parseMdTable }                from './parsemdTable';
import type { Netlist, NetlistConnection } from './contracts';

// Required normalised column names (after parseMdTable normalises them)
const COL_FROM_INSTANCE = 'from_instance';
const COL_FROM_PIN      = 'from_pin';
const COL_TO_INSTANCE   = 'to_instance';
const COL_TO_PIN        = 'to_pin';

/**
 * Parse wiring.md content into a Netlist.
 *
 * @param markdown - Raw string content of wiring.md
 * @param sourceName - Used in error messages (e.g. "builds/f450-quad/wiring.md")
 * @returns Typed Netlist — array of NetlistConnection
 * @throws If any row is missing a required cell, or if the table is absent
 *
 * @example
 * const md = await fs.readFile('builds/f450-quad/wiring.md', 'utf8');
 * const netlist = parseWiring(md, 'builds/f450-quad/wiring.md');
 * // netlist[0] → { from: { instanceId: 'esp32_1', pin: 'GPIO13' }, to: { instanceId: 'esc_1', pin: 'SIG' } }
 */
export function parseWiring(markdown: string, sourceName = 'wiring.md'): Netlist {
  const rows = parseMdTable(markdown);

  if (rows.length === 0) {
    throw new Error(
      `[parseWiring] No table rows found in ${sourceName}. ` +
      `Check that the file contains a GFM pipe table with pipe-delimited rows.`
    );
  }

  // Validate headers exist on first row
  const firstRow = rows[0];
  const required = [COL_FROM_INSTANCE, COL_FROM_PIN, COL_TO_INSTANCE, COL_TO_PIN];
  const missing = required.filter(col => !(col in firstRow));

  if (missing.length > 0) {
    throw new Error(
      `[parseWiring] ${sourceName} is missing required columns: ${missing.join(', ')}. ` +
      `Expected headers: "From Instance", "From Pin", "To Instance", "To Pin".`
    );
  }

  const netlist: Netlist = rows.map((row, idx): NetlistConnection => {
    const fromInstance = row[COL_FROM_INSTANCE];
    const fromPin      = row[COL_FROM_PIN];
    const toInstance   = row[COL_TO_INSTANCE];
    const toPin        = row[COL_TO_PIN];

    // Fail loudly — a missing cell means a broken wire, not a soft warning
    const emptyCells: string[] = [];
    if (!fromInstance) emptyCells.push('From Instance');
    if (!fromPin)      emptyCells.push('From Pin');
    if (!toInstance)   emptyCells.push('To Instance');
    if (!toPin)        emptyCells.push('To Pin');

    if (emptyCells.length > 0) {
      throw new Error(
        `[parseWiring] ${sourceName} row ${idx + 1} is missing: ${emptyCells.join(', ')}. ` +
        `Every wiring row must have all four cells populated.`
      );
    }

    // Strip comment markers — allow rows like "esp32_1 | GPIO13 | esc_1 | SIG  # throttle ch1"
    return {
      from: { instanceId: stripComment(fromInstance), pin: stripComment(fromPin) },
      to:   { instanceId: stripComment(toInstance),   pin: stripComment(toPin) },
    };
  });

  return netlist;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Strip inline comments ("# ...") from a cell value and trim whitespace. */
function stripComment(cell: string): string {
  return cell.split('#')[0].trim();
}