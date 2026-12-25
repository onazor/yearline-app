// quotes are only needed around text with commas, quotes, or line breaks
const cell = (value: string | number | null) => (/[",\r\n]/.test(String(value ?? "")) ? `"${String(value).replaceAll('"', '""')}"` : String(value ?? ""));

export const toCsv = (rows: (string | number | null)[][]) => rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
