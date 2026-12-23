import type { PipelineInquiry } from '@/lib/api/operations';
import { INCOTERMS } from '@/lib/inquiryParser';

export const AGENT_MODES = ['Air', 'Ocean', 'Land'] as const;
export type AgentMode = (typeof AGENT_MODES)[number];

export function agentCountries(agents: Array<{ country?: string | null }>) {
  return [...new Set(agents.map((agent) => String(agent.country || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function matchesAgentFilter(
  agent: { country?: string | null; mode?: string | null },
  country: string,
  mode: string,
) {
  const wantedCountry = country.trim().toLowerCase();
  if (wantedCountry && String(agent.country || '').trim().toLowerCase() !== wantedCountry) return false;
  if (mode && String(agent.mode || '') !== mode) return false;
  return true;
}

export const COLUMNS = [
  { id: 'to_send', label: 'To send', bar: 'var(--faint)', empty: 'Not sent to any agent yet' },
  { id: 'waiting', label: 'Waiting for rates', bar: 'var(--warn)', empty: 'Sent, no rates back yet' },
  { id: 'choose_best', label: 'Combine rates', bar: 'var(--accent)', empty: 'Rates in — add agents to the quote' },
  { id: 'best_selected', label: 'Combined quote', bar: 'var(--ok)', empty: 'Agents selected for the quote' },
] as const;

const NOISE = /^(dear|hi|hello|pallets|product|kindly|please|good|team)\b/i;

export function formatRoute(inquiry: Pick<PipelineInquiry, 'route' | 'title' | 'requirement'>) {
  const tidy = (value: string) => value.replace(/\s+/g, ' ').trim();
  const lines = (inquiry.requirement || '').split('\n').map(tidy).filter(Boolean);
  const pool = [inquiry.route, inquiry.title, ...lines].map((line) => tidy(line || '')).filter(Boolean);
  const lane = pool.find((line) => /[→>]|\bto\b| - /.test(line) && !/^(dear|hi|hello|good)\b/i.test(line));
  if (lane) return lane.slice(0, 72);
  const prose = lines.find((line) => line.length > 12 && !NOISE.test(line));
  if (prose) return prose.slice(0, 60);
  const message = lines.join(' ').replace(/^(dear|hi|hello|good)\b[^.]{0,40}/i, '').trim();
  return (message || pool.find((line) => !NOISE.test(line)) || '').slice(0, 60);
}

export function websiteHref(website: string) {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

const INCOTERM_RE = new RegExp(`\\b(${INCOTERMS.join('|')})\\b`, 'i');
const MODE_RE = /\b(air|ocean|sea|land|road|truck|rail|courier|fcl|lcl)\b/i;

/**
 * Reads From, To, Mode, Incoterm and Commodity back out of the requirement text the intake
 * form writes ("Origin → Destination · Mode · Incoterm" then a cargo line). Blank when absent.
 */
export function parseInquiryRoute(inquiry: Pick<PipelineInquiry, 'title' | 'requirement'>) {
  const out = { from: '', to: '', mode: '', incoterm: '', commodity: '' };
  const lines = (inquiry.requirement || '').split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const pool = [...lines, String(inquiry.title || '').trim()].filter(Boolean);
  const routeIndex = pool.findIndex((line) => /→|->/.test(line));
  if (routeIndex < 0) {
    const lane = String(inquiry.title || '').match(/^(.{2,60}?)\s+to\s+(.{2,60})$/i);
    if (lane) {
      out.from = lane[1].trim();
      out.to = lane[2].trim();
    }
    const text = pool.join(' ');
    out.incoterm = text.match(INCOTERM_RE)?.[1].toUpperCase() || '';
    const mode = text.match(MODE_RE)?.[0] || '';
    out.mode = /^[fl]cl$/i.test(mode) ? mode.toUpperCase() : mode.charAt(0).toUpperCase() + mode.slice(1).toLowerCase();
    return out;
  }

  const [lane, ...rest] = pool[routeIndex].split(' · ').map((part) => part.trim());
  const [from, to] = lane.split(/\s*(?:→|->)\s*/);
  out.from = (from || '').trim();
  out.to = (to || '').trim();
  for (const part of rest) {
    const term = part.match(INCOTERM_RE);
    if (term && !out.incoterm) out.incoterm = term[1].toUpperCase();
    else if (MODE_RE.test(part) && !out.mode) out.mode = part;
  }

  const cargo = routeIndex < lines.length ? lines[routeIndex + 1] : '';
  if (cargo && (cargo.includes(' · ') || cargo.length <= 60)) {
    out.commodity = cargo.split(' · ')[0].trim();
  }
  return out;
}

export function inquiryDayKey(iso?: string | null) {
  if (!iso) return '';
  const date = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function fmtInqDate(iso?: string | null) {
  if (!iso) return 'No date';
  const date = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(date.getTime())) return 'No date';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function dayShort(iso?: string | null) {
  if (!iso) return 'No inquiry date';
  const date = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(date.getTime())) return 'No inquiry date';
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function ageParts(createdAt: string) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const received = new Date(inquiryDayKey(createdAt) + 'T00:00:00');
  const days = Number.isNaN(received.getTime()) ? 0 : Math.max(0, Math.round((start.getTime() - received.getTime()) / 86400000));
  const tone = days >= 4 ? 'crit' as const : days >= 2 ? 'warn' as const : 'ok' as const;
  return { label: fmtInqDate(createdAt), tone, days };
}

export function personHue(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes('padma')) return '#1D4ED8';
  if (lower.includes('vikram')) return '#A8201A';
  if (lower.includes('amal')) return '#0B6B3F';
  if (lower.includes('manju')) return '#0F6B5F';
  return '#1A44B8';
}

export function initial(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

export function money(amount?: number | null, currency?: string | null) {
  if (amount == null) return '';
  return `${currency || ''} ${Number(amount).toLocaleString()}`.trim();
}

export function quoteText(notes?: string | null, amount?: number | null, currency?: string | null) {
  const pasted = String(notes || '').trim();
  if (pasted) return pasted;
  return money(amount, currency);
}

export function quoteShort(notes?: string | null, amount?: number | null, currency?: string | null) {
  const first = quoteText(notes, amount, currency).split('\n').map((line) => line.trim()).find(Boolean) || '';
  return first.length > 48 ? `${first.slice(0, 47)}…` : first;
}

export function parsePricingNotes(notes?: string | null) {
  const empty = {
    profit: '',
    final: '',
    sent: false,
    sentAt: '',
    revised: '',
    revisedProfit: '',
    revisedAt: '',
    revisedSent: false,
  };
  if (!notes?.trim()) return empty;
  try {
    const parsed = JSON.parse(notes) as {
      profit?: string;
      final?: string;
      sent?: boolean;
      sent_at?: string;
      revised?: string;
      revised_profit?: string;
      revised_at?: string;
      revised_sent?: boolean;
    };
    return {
      profit: String(parsed.profit || '').trim(),
      final: String(parsed.final || '').trim(),
      sent: Boolean(parsed.sent),
      sentAt: String(parsed.sent_at || '').trim(),
      revised: String(parsed.revised || '').trim(),
      revisedProfit: String(parsed.revised_profit || '').trim(),
      revisedAt: String(parsed.revised_at || '').trim(),
      revisedSent: Boolean(parsed.revised_sent),
    };
  } catch {
    return { ...empty, final: notes.trim() };
  }
}

export function hasFinalQuote(notes?: string | null) {
  return Boolean(parsePricingNotes(notes).final);
}

export function hasQuoteSent(notes?: string | null) {
  return parsePricingNotes(notes).sent;
}

export function hasRevisedQuote(notes?: string | null) {
  return Boolean(parsePricingNotes(notes).revised);
}

export function dayGroup(iso: string) {
  const date = new Date(iso);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const yesterday = new Date(start);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date >= start) return 'Today';
  if (date >= yesterday) return 'Yesterday';
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
