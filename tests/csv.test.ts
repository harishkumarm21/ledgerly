import { describe, expect, it } from "vitest";
import { csvCell, parseCsv } from "@/lib/csv";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, commas, CRLF, BOM and blank lines", () => {
    const text = '﻿a,b\r\n"x, y","He said ""hi"""\n\n1,2\n';
    expect(parseCsv(text)).toEqual([["a", "b"], ["x, y", 'He said "hi"'], ["1", "2"]]);
  });

  it("keeps newlines inside quoted cells", () => {
    expect(parseCsv('note\n"line 1\nline 2"')).toEqual([["note"], ["line 1\nline 2"]]);
  });
});

describe("csvCell", () => {
  it("quotes cells with commas or quotes", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });

  it("blocks spreadsheet formulas in text cells", () => {
    expect(csvCell("=SUM(A1)", { text: true })).toBe("'=SUM(A1)");
    expect(csvCell("-5", { text: true })).toBe("'-5");
    expect(csvCell("-5")).toBe("-5"); // numbers are not text cells
  });

  it("round-trips through the parser", () => {
    const values = ["plain", "a,b", 'q"q', "multi\nline"];
    const line = values.map((v) => csvCell(v)).join(",");
    expect(parseCsv(line)).toEqual([values]);
  });
});
