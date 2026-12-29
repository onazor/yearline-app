// quotes are only needed around text with commas, quotes, or line breaks
const cell = (value: string | number | null) => (/[",\r\n]/.test(String(value ?? "")) ? `"${String(value).replaceAll('"', '""')}"` : String(value ?? ""));

export const toCsv = (rows: (string | number | null)[][]) => rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";

// reads the text of a CSV file into rows of cells
export function parseCsv(file: string) {
  const rows: string[][] = [[]];
  // each match is one cell and what ends it: a comma, a line break, or the end of the file
  for (const [match, quoted, plain, end] of file.replace(/^\ufeff/, "").matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    if (!match && !rows.at(-1)!.length) break;
    rows.at(-1)!.push(quoted?.replaceAll('""', '"') ?? plain);
    if (!end) break;
    if (end !== ",") rows.push([]);
  }
  return rows.filter((row) => row.length);
}
