'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ocrFreightImages } from '@/components/freight-rates/freightExtract';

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

function clipboardImages(data: DataTransfer | null) {
  const files = [...(data?.files || [])].filter((f) => f.type.startsWith('image/'));
  if (files.length) return files;
  return [...(data?.items || [])]
    .filter((item) => item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((file): file is File => Boolean(file));
}

export function FreightRateIntake({ kind, text, onText, busy, status, onExtractText, onClear, active = true }: Props) {
  const [shots, setShots] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [localStatus, setLocalStatus] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const urls = shots.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [shots]);

  const addFiles = (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    setShots((prev) => [...prev, ...images].slice(0, 8));
    setLocalStatus(`${images.length} screenshot${images.length > 1 ? 's' : ''} added.`);
  };

  useEffect(() => {
    if (!active) return;
    const onPaste = (e: ClipboardEvent) => {
      const images = clipboardImages(e.clipboardData);
      if (images.length) {
        e.preventDefault();
        addFiles(images);
        return;
      }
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
    if (reading || busy) return;
    let source = text.trim();
    if (shots.length) {
      setReading(true);
      try {
        const ocr = await ocrFreightImages(shots, setLocalStatus);
        source = [source, ocr].filter(Boolean).join('\n\n');
        if (ocr.trim()) onText(source);
        if (!ocr.trim() && !text.trim()) {
          toast.error('Could not read text from that screenshot. Try a clearer image or paste the email text.');
          return;
        }
      } catch {
        toast.error('Screenshot reading failed. Paste the email text instead.');
        return;
      } finally {
        setReading(false);
        setLocalStatus('');
      }
    }
    if (!source) {
      toast.error(kind === 'air' ? 'Paste air rate text or a screenshot first.' : 'Paste rate text or a screenshot first.');
      return;
    }
    await onExtractText(source);
  };

  return (
    <div className="card intake">
      <h3>{kind === 'air' ? 'Add air rates from email' : 'Add rates from email'}</h3>
      <p className="mut" style={{ margin: '0 0 8px' }}>
        Paste the rate email or a table, or paste / upload a screenshot. We read it and fill the rates for review.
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
      <div
        className="shot-drop"
        tabIndex={0}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          addFiles([...e.dataTransfer.files]);
        }}
        onClick={() => inputRef.current?.click()}
      >
        <b>Paste a screenshot here</b>
        <p className="mut" style={{ margin: '4px 0 0' }}>
          Ctrl/Cmd+V, drop an image, or click to upload. Works for {kind === 'air' ? 'air' : 'ocean'} rate sheets.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            addFiles([...(e.target.files || [])]);
            e.target.value = '';
          }}
        />
      </div>
      {previews.length ? (
        <div className="shot-previews">
          {previews.map((src, i) => (
            <span key={src} className="shot-thumb">
              <img src={src} alt={`Rate screenshot ${i + 1}`} />
              <button
                type="button"
                className="btn sec sm"
                onClick={() => setShots((prev) => prev.filter((_, idx) => idx !== i))}
              >
                Remove
              </button>
            </span>
          ))}
        </div>
      ) : null}
      {(localStatus || status) && <p className="mut">{localStatus || status}</p>}
      <div className="row" style={{ marginTop: 8 }}>
        <button type="button" className="btn" onClick={run} disabled={busy || reading}>
          {reading || busy ? 'Extracting…' : 'Extract & auto fill'}
        </button>
        <button
          type="button"
          className="btn sec"
          onClick={() => {
            setShots([]);
            setLocalStatus('');
            onClear();
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
}
