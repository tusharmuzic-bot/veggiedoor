/** Builds a CSV export of recent webhook deliveries for support troubleshooting. */
export type CsvDelivery = {
  id: string;
  event_id: string | null;
  event_type: string | null;
  order_id: string | null;
  payment_id: string | null;
  signature_valid: boolean;
  status: string;
  reason: string | null;
  attempts: number;
  received_at: string;
  processed_at: string | null;
};

const COLUMNS: Array<keyof CsvDelivery> = [
  "received_at",
  "processed_at",
  "status",
  "event_type",
  "event_id",
  "order_id",
  "payment_id",
  "signature_valid",
  "attempts",
  "reason",
  "id",
];

function cell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function deliveriesToCsv(rows: CsvDelivery[]): string {
  const header = COLUMNS.join(",");
  const body = rows.map((r) => COLUMNS.map((c) => cell(r[c])).join(",")).join("\n");
  return `${header}\n${body}\n`;
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
