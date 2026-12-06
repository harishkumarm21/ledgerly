// Minimal RFC 4180 CSV: commas, "quoted, fields", "" escaped quotes, newlines inside quotes.

const FORMULA_START = /^[=+\-@\t\r]/;

// One cell → safe CSV text
export function csvCell(value: string | number | null | undefined, { text = false } = {}) {
  let s = value == null ? "" : String(value);
  // CSV injection: Excel runs cells starting with = + - @ as formulas
  if (text && FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsvLine(cells: string[]) {
  return cells.join(",");
}

// CSV text → rows of cells (character-by-character state machine)
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, ""); // drop Excel's BOM
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }   // "" → "
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;                     // CRLF
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }

  return rows.filter((r) => r.some((c) => c.trim() !== ""));          // skip blank lines
}
