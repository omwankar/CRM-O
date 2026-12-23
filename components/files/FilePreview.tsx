'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { permanentStorageUrl } from '@/lib/api/storage';

type PreviewFile = { url: string; name?: string | null };
type PreviewKind = 'image' | 'pdf' | 'office' | 'text' | 'other';

const listeners = new Set<(file: PreviewFile | null) => void>();

/** Open a file in the in-app viewer instead of downloading it. */
export function openFilePreview(file: PreviewFile) {
  if (!file.url || file.url === '#') return;
  listeners.forEach((listener) => listener(file));
}

function extensionOf(file: PreviewFile) {
  const source = String(file.name || '').trim() || decodeURIComponent(String(file.url).split('?')[0].split('/').pop() || '');
  return source.split('.').pop()?.toLowerCase() || '';
}

export function previewKind(file: PreviewFile): PreviewKind {
  const ext = extensionOf(file);
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif'].includes(ext)) return 'image';
  if (ext === 'pdf') return 'pdf';
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext)) return 'office';
  if (['txt', 'csv', 'json', 'md', 'log'].includes(ext)) return 'text';
  return 'other';
}

function displayName(file: PreviewFile) {
  return String(file.name || '').trim() || decodeURIComponent(String(file.url).split('?')[0].split('/').pop() || 'File');
}

/** Mount once near the app root. */
export function FilePreviewHost() {
  const [file, setFile] = useState<PreviewFile | null>(null);

  useEffect(() => {
    listeners.add(setFile);
    return () => {
      listeners.delete(setFile);
    };
  }, []);

  const url = file ? permanentStorageUrl(file.url) : '';
  const kind = file ? previewKind(file) : 'other';
  const name = file ? displayName(file) : '';

  return (
    <Dialog open={Boolean(file)} onOpenChange={(open) => { if (!open) setFile(null); }}>
      <DialogContent className="flex h-[88vh] w-[95vw] max-w-[95vw] flex-col gap-3 p-4 sm:max-w-5xl">
        <div className="flex items-center gap-3 pr-8">
          <DialogTitle className="min-w-0 flex-1 truncate text-base">{name}</DialogTitle>
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open in new tab
            </a>
          ) : null}
        </div>
        <div className="min-h-0 flex-1 overflow-hidden rounded-md border bg-muted/30">
          {kind === 'image' ? (
            <div className="flex h-full w-full items-center justify-center overflow-auto p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={name} className="max-h-full max-w-full object-contain" />
            </div>
          ) : kind === 'pdf' || kind === 'text' ? (
            <iframe src={url} title={name} className="h-full w-full bg-white" />
          ) : kind === 'office' ? (
            <iframe
              src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`}
              title={name}
              className="h-full w-full bg-white"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
              <FileText className="h-10 w-10" />
              <p>This file type can&apos;t be previewed here.</p>
              {url ? (
                <a href={url} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
                  Open in new tab
                </a>
              ) : null}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
