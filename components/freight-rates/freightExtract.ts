import type { AirFreightRate, OceanFreightRate } from '@/lib/api/freightRates';
import { todayIso } from '@/components/freight-rates/freightHelpers';
import type { AirExtractResult, AirExtractRow, OceanExtractResult, OceanExtractRow } from '@/lib/freightLlm';

export type { AirExtractResult, AirExtractRow, OceanExtractResult, OceanExtractRow };

export async function extractFreightWithLlm(kind: 'ocean' | 'air', text: string, images: File[]) {
  const body = new FormData();
  body.set('kind', kind);
  body.set('text', text);
  images.forEach((file) => body.append('images', file));
  const response = await fetch('/api/freight-rates/extract', {
    method: 'POST',
    body,
    credentials: 'include',
  });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    kind?: 'ocean' | 'air';
    result?: OceanExtractResult | AirExtractResult;
  };
  if (!response.ok || !payload.result) {
    throw new Error(payload.error || 'Could not read those rates.');
  }
  return { kind: payload.kind === 'air' || payload.kind === 'ocean' ? payload.kind : kind, result: payload.result };
}

export function oceanRowsToPayload(
  rows: OceanExtractRow[],
  meta: {
    agent_name: string;
    origin_country: string;
    dest_country: string;
    valid_from: string;
    valid_to: string;
    remarks?: string;
    pols?: string[];
    split?: boolean;
  },
): Array<Omit<OceanFreightRate, 'id'>> {
  const pols = meta.split && meta.pols && meta.pols.length ? meta.pols : null;
  const out: Array<Omit<OceanFreightRate, 'id'>> = [];
  rows.forEach((r) => {
    const targets = pols || [r.pol];
    targets.forEach((pol) => {
      out.push({
        agent_name: meta.agent_name,
        route_type: 'Port to Port',
        mode: r.mode,
        unit: r.unit,
        origin_country: meta.origin_country || r.origin_country,
        pol: pol || r.pol,
        region: r.region || null,
        dest_country: r.dest_country || meta.dest_country,
        pod: r.pod,
        container: r.container,
        rate: Number(r.rate),
        currency: r.currency || 'USD',
        transit_time: r.transit_time || null,
        valid_from: r.valid_from || meta.valid_from,
        valid_to: r.valid_to || meta.valid_to,
        free_time: r.free_time || null,
        carrier: r.carrier || null,
        etd: r.etd || null,
        via: r.via || null,
        remarks: [meta.remarks, r.remarks].filter(Boolean).join(' · ') || null,
        received_at: todayIso(),
      });
    });
  });
  return out.filter((r) => r.agent_name && r.pol && r.pod && r.container && r.valid_to && Number.isFinite(Number(r.rate)));
}

export function airRowsToPayload(
  rows: AirExtractRow[],
  meta: { agent_name: string; valid_from: string; valid_to: string },
): Array<Omit<AirFreightRate, 'id'>> {
  return rows
    .filter((r) => meta.agent_name && r.origin_airport && r.dest_airport && meta.valid_to)
    .map((r) => ({
      agent_name: meta.agent_name,
      origin_country: r.origin_country,
      origin_airport: r.origin_airport.toUpperCase(),
      dest_country: r.dest_country,
      dest_airport: r.dest_airport.toUpperCase(),
      airline: r.airline || null,
      min_charge: r.min_charge,
      breaks: r.breaks,
      fsc: r.fsc,
      ssc: 0,
      currency: r.currency || 'USD',
      transit_time: r.transit_time || null,
      frequency: r.frequency || null,
      via: r.via || null,
      valid_from: meta.valid_from,
      valid_to: meta.valid_to,
      remarks: r.remarks || null,
      received_at: todayIso(),
    }));
}
