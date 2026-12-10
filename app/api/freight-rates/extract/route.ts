import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import {
  airExtractPrompt,
  normalizeAirResult,
  normalizeOceanResult,
  oceanExtractPrompt,
  parseModelJson,
  type AirExtractResult,
  type OceanExtractResult,
} from '@/lib/freightLlm';

export const runtime = 'nodejs';
export const maxDuration = 120;

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

type Kind = 'ocean' | 'air';
type Extracted = OceanExtractResult | AirExtractResult;

function mimeOf(file: File, bytes: Uint8Array) {
  if (ALLOWED.has(file.type)) return file.type;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'image/png';
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return 'image/gif';
  if (bytes[0] === 0x52 && bytes[1] === 0x49) return 'image/webp';
  return '';
}

function contentText(content: unknown) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && 'text' in part) return String((part as { text?: unknown }).text || '');
        return '';
      })
      .join('');
  }
  return '';
}

type ModelCall =
  | { ok: true; result: Extracted }
  | { ok: false; status: number; error: string };

async function askModel(
  apiKey: string,
  kind: Kind,
  content: Array<Record<string, unknown>>,
  careful: boolean,
): Promise<ModelCall> {
  const prompt = kind === 'air' ? airExtractPrompt() : oceanExtractPrompt();
  const instruction = careful
    ? `${kind === 'air' ? 'Read the attached screenshot or text carefully and extract every visible air freight rate.' : 'Read the attached screenshot or text carefully and extract every visible ocean freight rate.'}`
    : '';
  const userContent = instruction
    ? [{ type: 'text', text: instruction }, ...content]
    : content;

  let response: Response;
  try {
    response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-flash',
        temperature: 0,
        max_tokens: 32000,
        thinking: { type: 'disabled' },
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: userContent },
        ],
      }),
    });
  } catch {
    return { ok: false, status: 502, error: 'Could not reach the rate reader. Try again.' };
  }

  const payload = (await response.json().catch(() => null)) as {
    error?: { message?: string };
    choices?: Array<{ finish_reason?: string; message?: { content?: unknown } }>;
  } | null;

  if (!response.ok) {
    return { ok: false, status: 502, error: payload?.error?.message || 'The rate reader could not process that input.' };
  }

  const choice = payload?.choices?.[0];
  if (choice?.finish_reason === 'length') {
    return { ok: false, status: 422, error: 'That rate sheet is too large to read in one go. Send fewer rows or screenshots.' };
  }

  try {
    const parsed = parseModelJson(contentText(choice?.message?.content));
    const result = kind === 'air' ? normalizeAirResult(parsed) : normalizeOceanResult(parsed);
    return { ok: true, result };
  } catch {
    return { ok: false, status: 502, error: 'The rate reader returned an unreadable result. Try again.' };
  }
}

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json({ error: 'Sign-in is not configured.' }, { status: 500 });
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {},
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'Freight extraction is not configured.' }, { status: 500 });
  }

  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: 'Send the rate text or screenshots again.' }, { status: 400 });

  const kind: Kind = String(form.get('kind') || '') === 'air' ? 'air' : 'ocean';
  const text = String(form.get('text') || '').trim();
  const files = form.getAll('images').filter((item): item is File => item instanceof File).slice(0, 8);

  if (!text && !files.length) {
    return NextResponse.json({ error: 'Paste rate text or add a screenshot first.' }, { status: 400 });
  }

  const content: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: text
        ? `Extract the freight rates from this text and any attached screenshots.\n\n${text}`
        : 'Extract the freight rates from the attached screenshots.',
    },
  ];

  for (const file of files) {
    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: 'Each screenshot must be under 8 MB.' }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = mimeOf(file, bytes);
    if (!mime) {
      return NextResponse.json({ error: 'Use a JPEG, PNG, GIF, or WebP screenshot.' }, { status: 400 });
    }
    content.push({
      type: 'image_url',
      image_url: {
        url: `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`,
        detail: 'original',
      },
    });
  }

  const other: Kind = kind === 'air' ? 'ocean' : 'air';
  let failure: ModelCall | null = null;

  const first = await askModel(apiKey, kind, content, false);
  if (first.ok && first.result.found) {
    return NextResponse.json({ kind, result: first.result });
  }
  if (!first.ok) failure = first;

  const second = await askModel(apiKey, other, content, false);
  if (second.ok && second.result.found) {
    return NextResponse.json({ kind: other, result: second.result });
  }
  if (!second.ok && !failure) failure = second;

  if (files.length) {
    const retry = await askModel(apiKey, kind, content, true);
    if (retry.ok && retry.result.found) {
      return NextResponse.json({ kind, result: retry.result });
    }
    if (!retry.ok && !failure) failure = retry;
  }

  if (failure && !first.ok && !second.ok) {
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }

  return NextResponse.json(
    { error: 'No freight rates were found in that text or screenshot.' },
    { status: 422 },
  );
}
