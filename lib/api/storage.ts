import { apiRequest } from '@/lib/api/client';
import { supabase } from '@/lib/auth';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export type UploadedCrmFile = {
  path: string;
  url: string;
  file_name: string;
  mime_type: string;
  size: number;
};

type SignedUpload = {
  bucket: string;
  path: string;
  token: string;
  signedUploadUrl: string;
  url: string;
};

/**
 * Signed Supabase links expire (the documents bucket is public), so rewrite
 * `/object/sign/<bucket>/<path>?token=…` to the permanent `/object/public/` form.
 */
export function permanentStorageUrl(url?: string | null): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  const match = raw.match(/^(https?:\/\/[^/]+\/storage\/v1\/object\/)sign\/([^?]+)(\?.*)?$/i);
  return match ? `${match[1]}public/${match[2]}` : raw;
}

export async function resolveStorageUrl(pathOrUrl: string): Promise<string> {
  if (!pathOrUrl) return '#';
  if (/^https?:\/\//i.test(pathOrUrl)) return permanentStorageUrl(pathOrUrl);
  const { url } = (await apiRequest(`/storage/url?path=${encodeURIComponent(pathOrUrl)}`)) as { url: string };
  return url || '#';
}

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  txt: 'text/plain',
  csv: 'text/csv',
  json: 'application/json',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

/** Browsers sometimes leave File.type empty; without a real type the file downloads instead of opening. */
export function contentTypeFor(file: File) {
  if (file.type && file.type !== 'application/octet-stream') return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

export async function uploadCrmFile(folder: string, file: File): Promise<UploadedCrmFile> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File is too large (max 20 MB).');
  }
  const contentType = contentTypeFor(file);

  const signed = (await apiRequest('/storage/signed-upload', {
    method: 'POST',
    body: JSON.stringify({
      folder,
      file_name: file.name,
      content_type: contentType,
    }),
  })) as SignedUpload;

  const { error } = await supabase.storage
    .from(signed.bucket)
    .uploadToSignedUrl(signed.path, signed.token, file, { contentType });
  if (error) {
    throw new Error(error.message || 'Could not upload the file. Please try again.');
  }

  return {
    path: signed.path,
    url: permanentStorageUrl(signed.url),
    file_name: file.name,
    mime_type: contentType,
    size: file.size,
  };
}

const JUNK_FILE = /^(?:\.DS_Store|Thumbs\.db|desktop\.ini)$/i;

function isJunkFile(file: File) {
  return !file.name || JUNK_FILE.test(file.name);
}

function relativePath(file: File) {
  return String((file as File & { webkitRelativePath?: string }).webkitRelativePath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
}

/** Top-level folder from a directory pick, e.g. "Jan invoices/a.pdf" → "Jan invoices". */
export function folderNameFromFile(file: File): string | null {
  const parts = relativePath(file).split('/').filter(Boolean);
  return parts.length >= 2 ? parts[0] : null;
}

/** Path inside the top folder, e.g. "Jan invoices/vendor/a.pdf" → "vendor/a.pdf". */
export function fileNameFromFolderPick(file: File): string {
  const parts = relativePath(file).split('/').filter(Boolean);
  if (parts.length >= 2) return parts.slice(1).join('/');
  return file.name;
}

function hideAndPick(input: HTMLInputElement): Promise<File[]> {
  input.style.position = 'fixed';
  input.style.left = '-9999px';
  return new Promise((resolve) => {
    const done = (files: File[]) => {
      input.remove();
      resolve(files.filter((f) => !isJunkFile(f)));
    };
    input.addEventListener('change', () => done(Array.from(input.files || [])));
    input.addEventListener('cancel', () => done([]));
    document.body.appendChild(input);
    input.click();
  });
}

export function pickFiles(options?: { multiple?: boolean; accept?: string }): Promise<File[]> {
  const input = document.createElement('input');
  input.type = 'file';
  input.multiple = Boolean(options?.multiple);
  if (options?.accept) input.accept = options.accept;
  return hideAndPick(input);
}

/** Native folder picker. Files include webkitRelativePath so folder names can be kept. */
export function pickFolder(): Promise<File[]> {
  const input = document.createElement('input');
  input.type = 'file';
  input.multiple = true;
  input.setAttribute('webkitdirectory', '');
  input.setAttribute('directory', '');
  (input as HTMLInputElement & { webkitdirectory: boolean }).webkitdirectory = true;
  return hideAndPick(input);
}
