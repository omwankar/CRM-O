import type { AirFreightRate, OceanFreightRate } from '@/lib/api/freightRates';

export type RateStatus = 'Active' | 'Expiring' | 'Expired';

export const WEIGHT_BREAKS: Array<[string, string]> = [
  ['N', '<45kg'],
  ['45', '+45kg'],
  ['100', '+100kg'],
  ['300', '+300kg'],
  ['500', '+500kg'],
  ['1000', '+1000kg'],
];

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function fmtDate(d?: string | null) {
  if (!d) return '';
  const date = new Date(d.length <= 10 ? `${d}T00:00:00` : d);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function rateStatus(validFrom: string, validTo: string): RateStatus {
  const t = new Date(`${todayIso()}T00:00:00`).getTime();
  const to = new Date(`${validTo}T00:00:00`).getTime();
  const from = new Date(`${validFrom}T00:00:00`).getTime();
  if (Number.isNaN(to) || to < t) return 'Expired';
  if (!Number.isNaN(from) && from > t) return 'Active';
  if ((to - t) / 86400000 <= 7) return 'Expiring';
  return 'Active';
}

export function money(n?: number | null) {
  if (n == null || Number.isNaN(Number(n))) return '–';
  return Number(n).toLocaleString();
}

export function ctKey(c?: string | null) {
  const v = String(c || '')
    .toUpperCase()
    .replace(/\s/g, '');
  if (/^20/.test(v)) return '20GP';
  if (/^40(HQ|HC)/.test(v)) return '40HC';
  if (/^40/.test(v)) return '40GP';
  return v || c || '';
}

export function avatarInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const AV_COLORS = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#db2777', '#0891b2'];

export function avatarColor(name: string) {
  const i = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AV_COLORS.length;
  return AV_COLORS[i];
}

export function matchText(haystack: string[], q: string) {
  if (!q.trim()) return true;
  const needle = q.toLowerCase();
  return haystack.join(' ').toLowerCase().includes(needle);
}

export type LaneRow = {
  n: string;
  cells: Record<string, number>;
  car: string[];
  to?: string;
  stt: RateStatus;
};

export type OceanLane = {
  key: string;
  pol: string;
  pod: string;
  oc: string;
  dc: string;
  rows: LaneRow[];
  best: Record<string, { f: number; agent: string } | null>;
};

export function buildOceanLanes(
  rates: OceanFreightRate[],
  mode: 'FCL' | 'LCL',
  opts: { q?: string; ag?: string; oc?: string; cr?: string; exp?: boolean } = {},
): { cols: string[]; lanes: OceanLane[] } {
  const rs = rates.filter(
    (x) =>
      (x.mode || 'FCL') === mode &&
      (opts.exp || rateStatus(x.valid_from, x.valid_to) !== 'Expired') &&
      matchText([x.origin_country, x.pol, x.dest_country, x.pod, x.agent_name, x.container, x.remarks || ''], opts.q || '') &&
      (!opts.ag || x.agent_name === opts.ag) &&
      (!opts.oc || x.origin_country === opts.oc) &&
      (!opts.cr || x.carrier === opts.cr),
  );

  const cols =
    mode === 'FCL'
      ? [...new Set(['20GP', '40GP', '40HC', ...rs.map((x) => ctKey(x.container)).filter(Boolean)])]
      : [...new Set(rs.map((x) => x.container).filter(Boolean))];

  const L: Record<string, OceanLane & { ag: Record<string, LaneRow & { tos: Array<{ to: string; s: RateStatus }> }> }> = {};

  rs.forEach((x) => {
    const k = `${x.pol}|${x.pod}`;
    if (!L[k]) {
      L[k] = {
        key: k,
        pol: x.pol,
        pod: x.pod,
        oc: x.origin_country,
        dc: x.dest_country,
        rows: [],
        best: {},
        ag: {},
      };
    }
    const a =
      L[k].ag[x.agent_name] ||
      (L[k].ag[x.agent_name] = {
        n: x.agent_name,
        cells: {},
        car: [],
        tos: [],
        stt: 'Active',
      });
    const c = mode === 'FCL' ? ctKey(x.container) : x.container;
    if (!c) return;
    if (a.cells[c] == null || Number(x.rate) < a.cells[c]) a.cells[c] = Number(x.rate);
    if (x.carrier && !a.car.includes(x.carrier)) a.car.push(x.carrier);
    a.tos.push({ to: x.valid_to, s: rateStatus(x.valid_from, x.valid_to) });
  });

  const lanes = Object.values(L)
    .map((l) => {
      const rows = Object.values(l.ag).map((r) => {
        const live = r.tos.filter((t) => t.s !== 'Expired');
        const to = (live.length ? live : r.tos).map((t) => t.to).sort()[0];
        const stt: RateStatus = r.tos.some((t) => t.s === 'Expiring')
          ? 'Expiring'
          : live.length
            ? 'Active'
            : 'Expired';
        return { n: r.n, cells: r.cells, car: r.car, to, stt };
      });
      const best: Record<string, { f: number; agent: string } | null> = {};
      cols.forEach((c) => {
        let b: { f: number; agent: string } | null = null;
        rows.forEach((r) => {
          if (r.cells[c] != null && (!b || r.cells[c] < b.f)) b = { f: r.cells[c], agent: r.n };
        });
        best[c] = b;
      });
      return { key: l.key, pol: l.pol, pod: l.pod, oc: l.oc, dc: l.dc, rows, best };
    })
    .sort((a, b) => b.rows.length - a.rows.length || `${a.pol}${a.pod}`.localeCompare(`${b.pol}${b.pod}`));

  return { cols, lanes };
}

export type AirLane = {
  key: string;
  ol: string;
  dl: string;
  oc: string;
  dc: string;
  rows: Array<AirFreightRate & { stt: RateStatus }>;
  best: Record<string, { f: number; agent: string; al?: string | null } | null>;
};

export function buildAirLanes(
  rates: AirFreightRate[],
  opts: { q?: string; ag?: string; al?: string; exp?: boolean } = {},
): AirLane[] {
  const q = (opts.q || '').toLowerCase();
  const rs = rates.filter(
    (x) =>
      (opts.exp || rateStatus(x.valid_from, x.valid_to) !== 'Expired') &&
      (!q ||
        [x.origin_country, x.origin_airport, x.dest_country, x.dest_airport, x.agent_name, x.airline || '', x.remarks || '']
          .join(' ')
          .toLowerCase()
          .includes(q)) &&
      (!opts.ag || x.agent_name === opts.ag) &&
      (!opts.al || x.airline === opts.al),
  );

  const L: Record<string, AirLane> = {};
  rs.forEach((x) => {
    const k = `${x.origin_airport}|${x.dest_airport}`;
    if (!L[k]) {
      L[k] = {
        key: k,
        ol: x.origin_airport,
        dl: x.dest_airport,
        oc: x.origin_country,
        dc: x.dest_country,
        rows: [],
        best: {},
      };
    }
    L[k].rows.push({ ...x, stt: rateStatus(x.valid_from, x.valid_to) });
  });

  return Object.values(L)
    .map((l) => {
      WEIGHT_BREAKS.forEach(([k]) => {
        let b: { f: number; agent: string; al?: string | null } | null = null;
        l.rows.forEach((r) => {
          const v = r.breaks?.[k];
          if (v != null && v !== ('' as unknown as number) && (!b || Number(v) < b.f)) {
            b = { f: Number(v), agent: r.agent_name, al: r.airline };
          }
        });
        l.best[k] = b;
      });
      return l;
    })
    .sort((a, b) => b.rows.length - a.rows.length || `${a.ol}${a.dl}`.localeCompare(`${b.ol}${b.dl}`));
}

/** Lightweight text extract for ocean emails (no AI). */
export function extractOceanFromText(t: string) {
  const d: Partial<OceanFreightRate> = {
    mode: 'FCL',
    unit: 'Container',
    currency: 'USD',
    route_type: 'Port to Port',
    container: '40HQ',
    valid_from: todayIso(),
  };
  let m: RegExpMatchArray | null;
  if ((m = t.match(/from\s+([A-Za-z ]+?)\s+to\s+([A-Za-z ]+?)(?=[,.\n;]|\s+\d|\s+(20|40|45)|$)/i))) {
    d.pol = m[1].trim();
    d.pod = m[2].trim();
  } else if ((m = t.match(/([A-Za-z]+)\s*(?:to|-|→)\s*([A-Za-z]+)/))) {
    d.pol = m[1];
    d.pod = m[2];
  }
  if ((m = t.match(/\b(20|40|45)\s*(GP|HQ|HC|DC)\b/i))) d.container = m[1] + m[2].toUpperCase();
  if ((m = t.match(/\b(USD|EUR|GBP)\b/i))) d.currency = m[1].toUpperCase();
  const nums = [...t.matchAll(/(?:USD|EUR|GBP|\$)\s*([\d,]{3,6})|\b([\d,]{3,6})\s*(?:USD|EUR|GBP)/gi)];
  if (nums[0]) d.rate = Number((nums[0][1] || nums[0][2]).replace(/,/g, ''));
  if ((m = t.match(/(\d+)\s*[-–]\s*(\d+)\s*days/i))) d.transit_time = `${m[1]}–${m[2]} days`;
  if ((m = t.match(/(\d+)\s*days?\s*free|free\s*time\s*:?\s*(\d+)/i))) d.free_time = String(Number(m[1] || m[2]));
  if ((m = t.match(/(?:valid|validity)[^\d]{0,15}(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})/i))) {
    const x = new Date(`${m[1]} UTC`);
    if (!Number.isNaN(x.getTime())) d.valid_to = x.toISOString().slice(0, 10);
  }
  return d;
}

export function parseCsv(txt: string) {
  const out: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) {
      if (c === '"' && txt[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(cur);
      cur = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && txt[i + 1] === '\n') i++;
      row.push(cur);
      cur = '';
      if (row.some((x) => x.trim())) out.push(row);
      row = [];
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x.trim())) out.push(row);
  return out;
}

export const OCEAN_CSV_HEADER =
  'Agent,Origin Country,POL,Destination Country,POD,Container,Ocean Freight,Currency,Validity From,Validity To,Transit Time,Free Time,Remarks';
