'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';

type Props = {
  kind: 'ocean' | 'air';
  text: string;
  onText: (v: string) => void;
  busy: boolean;
  status: string;
  onExtractText: (text: string) => void | Promise<void>;
  onClear: () => void;
  active?: boolean;
};

function htmlToFreightText(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const tables = [...doc.querySelectorAll('table')];
  const tableText = tables
    .map((table) =>
      tableGrid(table)
        .map((row) => row.join('\t'))
        .join('\n'),
    )
    .join('\n\n');
  const clone = doc.body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('table').forEach((table) => table.remove());
  const rest = (clone.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return [rest, tableText].filter(Boolean).join('\n\n');
}

function tableGrid(table: HTMLTableElement) {
  const grid: string[][] = [];
  const occupy: Array<Array<string | undefined>> = [];
  [...table.rows].forEach((tr, r) => {
    grid[r] = grid[r] || [];
    let c = 0;
    [...tr.cells].forEach((cell) => {
      while (occupy[r]?.[c] != null) {
        grid[r][c] = occupy[r][c] || '';
        c += 1;
      }
      const value = (cell.textContent || '').replace(/\s+/g, ' ').trim();
      const colspan = cell.colSpan || 1;
      const rowspan = cell.rowSpan || 1;
      for (let i = 0; i < colspan; i += 1) {
        grid[r][c + i] = value;
        for (let k = 1; k < rowspan; k += 1) {
          occupy[r + k] = occupy[r + k] || [];
          occupy[r + k][c + i] = value;
        }
      }
      c += colspan;
    });
  });
  return grid;
}

export function FreightRateIntake({ kind, text, onText, busy, status, onExtractText, onClear, active = true }: Props) {
  useEffect(() => {
    if (!active) return;
    const onPaste = (e: ClipboardEvent) => {
      const html = e.clipboardData?.getData('text/html') || '';
      if (!/<table/i.test(html)) return;
      const tableText = htmlToFreightText(html);
      if (!tableText.trim()) return;
      e.preventDefault();
      onText(text ? `${text}\n${tableText}` : tableText);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [active, onText, text]);

  const run = async () => {
    if (busy) return;
    const source = text.trim();
    if (!source) {
      toast.error(kind === 'air' ? 'Paste air rate text first.' : 'Paste rate text first.');
      return;
    }
    await onExtractText(source);
  };

  return (
    <div className="card intake">
      <h3>{kind === 'air' ? 'Add air rates from email' : 'Add rates from email'}</h3>
      <p className="mut" style={{ margin: '0 0 8px' }}>
        Paste the rate email or a table. We read the text and fill the rates for review.
      </p>
      <textarea
        value={text}
        onChange={(e) => onText(e.target.value)}
        placeholder={
          kind === 'air'
            ? 'e.g. PVG to LHR, min 85, +45 5.40, +100 4.90, valid till 31 Dec 2026'
            : 'e.g. Shanghai to Felixstowe 40HQ USD 2700, 28-30 days, valid till 15 Dec 2026, 14 days free'
        }
      />
      {status ? <p className="mut">{status}</p> : null}
      <div className="row" style={{ marginTop: 8 }}>
        <button type="button" className="btn" onClick={run} disabled={busy}>
          {busy ? 'Extracting…' : 'Extract & auto fill'}
        </button>
        <button type="button" className="btn sec" onClick={onClear}>
          Clear
        </button>
      </div>
    </div>
  );
}
