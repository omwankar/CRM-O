export function exportToCSV<T extends Record<string, any>>(
  data: T[],
  filename: string,
  headers?: Partial<Record<keyof T, string>>
) {
  if (data.length === 0) return;

  // When headers are given, their order is the column order.
  const keys = (headers ? Object.keys(headers) : Object.keys(data[0])) as (keyof T)[];
  const headerRow = keys.map((key) => (headers?.[key] as string | undefined) || String(key));

  const cell = (value: unknown) => {
    const stringValue = value === null || value === undefined ? '' : String(value);
    if (/[",\n\r]/.test(stringValue)) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  };

  const csvContent = [
    headerRow.map(cell).join(','),
    ...data.map((row) => keys.map((key) => cell(row[key])).join(',')),
  ].join('\r\n');

  // BOM so Excel reads UTF-8 (arrows, accented names) correctly.
  const blob = new Blob(['\uFEFF', csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
