import type { AirFreightRate, OceanFreightRate } from '@/lib/api/freightRates';
import { fmtDate, money, rateStatus, WEIGHT_BREAKS, type RateStatus } from '@/components/freight-rates/freightHelpers';

export type FreightSuggestion = {
  id: string;
  kind: 'ocean' | 'air';
  agent_name: string;
  lane: string;
  detail: string;
  rate: number;
  currency: string;
  valid_to: string;
  status: RateStatus;
  notes: string;
  score: number;
};

function tidy(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function tokens(value: string) {
  return tidy(value)
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter((part) => part.length >= 2 && !['to', 'via', 'and', 'the', 'from'].includes(part));
}

export function parseRouteEnds(routeText: string, requirement = '') {
  const pool = [routeText, ...requirement.split('\n')].map(tidy).filter(Boolean);
  const lane = pool.find((line) => /[→>]|\bto\b| - /.test(line) && !/^(dear|hi|hello|good)\b/i.test(line)) || routeText;
  const split = tidy(lane).split(/\s*(?:→|->|>|\bto\b| - )\s*/i).map(tidy).filter(Boolean);
  if (split.length >= 2) {
    return { origin: split[0], destination: split[split.length - 1], lane: tidy(lane) };
  }
  return { origin: '', destination: '', lane: tidy(lane) };
}

function overlapScore(needle: string, haystack: string[]) {
  const n = tidy(needle).toLowerCase();
  if (!n) return 0;
  const joined = haystack.map((item) => tidy(item).toLowerCase()).filter(Boolean);
  if (joined.some((item) => item === n || item.includes(n) || n.includes(item))) return 3;
  const parts = tokens(n);
  if (!parts.length) return 0;
  let hits = 0;
  for (const part of parts) {
    if (joined.some((item) => item.includes(part) || tokens(item).includes(part))) hits += 1;
  }
  if (!hits) return 0;
  return hits === parts.length ? 2 : 1;
}

function statusRank(status: RateStatus) {
  if (status === 'Active') return 3;
  if (status === 'Expiring') return 2;
  return 0;
}

function airPrimaryBreak(rate: AirFreightRate) {
  for (const [key, label] of [...WEIGHT_BREAKS].reverse()) {
    const amount = rate.breaks?.[key];
    if (amount != null && Number.isFinite(Number(amount))) {
      return { key, label, amount: Number(amount) };
    }
  }
  if (rate.min_charge != null && Number.isFinite(Number(rate.min_charge))) {
    return { key: 'min', label: 'Min', amount: Number(rate.min_charge) };
  }
  return null;
}

export function formatOceanSuggestionNotes(rate: OceanFreightRate) {
  return [
    `${rate.pol} → ${rate.pod}`,
    rate.container,
    `${rate.currency || 'USD'} ${money(rate.rate)}`,
    rate.carrier || '',
    rate.valid_to ? `valid to ${fmtDate(rate.valid_to)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function formatAirSuggestionNotes(rate: AirFreightRate, detail: string, amount: number) {
  return [
    `${rate.origin_airport} → ${rate.dest_airport}`,
    detail,
    `${rate.currency || 'USD'} ${money(amount)}`,
    rate.airline || '',
    rate.valid_to ? `valid to ${fmtDate(rate.valid_to)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function matchFreightSuggestions(input: {
  routeText: string;
  requirement?: string;
  ocean: OceanFreightRate[];
  air: AirFreightRate[];
  limit?: number;
}): FreightSuggestion[] {
  const ends = parseRouteEnds(input.routeText, input.requirement || '');
  if (!ends.origin && !ends.destination) return [];

  const out: FreightSuggestion[] = [];

  for (const rate of input.ocean) {
    const status = rateStatus(rate.valid_from, rate.valid_to);
    if (status === 'Expired') continue;
    const originScore = overlapScore(ends.origin, [rate.pol, rate.origin_country]);
    const destScore = overlapScore(ends.destination, [rate.pod, rate.dest_country]);
    if (!originScore || !destScore) continue;
    const score = originScore + destScore + statusRank(status);
    out.push({
      id: `ocean:${rate.id}`,
      kind: 'ocean',
      agent_name: rate.agent_name,
      lane: `${rate.pol} → ${rate.pod}`,
      detail: rate.container,
      rate: Number(rate.rate),
      currency: rate.currency || 'USD',
      valid_to: rate.valid_to,
      status,
      notes: formatOceanSuggestionNotes(rate),
      score,
    });
  }

  for (const rate of input.air) {
    const status = rateStatus(rate.valid_from, rate.valid_to);
    if (status === 'Expired') continue;
    const primary = airPrimaryBreak(rate);
    if (!primary) continue;
    const originScore = overlapScore(ends.origin, [rate.origin_airport, rate.origin_country]);
    const destScore = overlapScore(ends.destination, [rate.dest_airport, rate.dest_country]);
    if (!originScore || !destScore) continue;
    const score = originScore + destScore + statusRank(status);
    out.push({
      id: `air:${rate.id}:${primary.key}`,
      kind: 'air',
      agent_name: rate.agent_name,
      lane: `${rate.origin_airport} → ${rate.dest_airport}`,
      detail: primary.label,
      rate: primary.amount,
      currency: rate.currency || 'USD',
      valid_to: rate.valid_to,
      status,
      notes: formatAirSuggestionNotes(rate, primary.label, primary.amount),
      score,
    });
  }

  return out
    .sort((a, b) => b.score - a.score || a.rate - b.rate || a.agent_name.localeCompare(b.agent_name))
    .slice(0, input.limit ?? 8);
}

export function pickSendForSuggestion(sends: Array<{ id: string; agent_name: string }>, agentName: string) {
  const needle = agentName.trim().toLowerCase();
  return sends.find((send) => send.agent_name.trim().toLowerCase() === needle) || null;
}
