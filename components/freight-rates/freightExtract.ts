import type { AirFreightRate, FreightAgent, OceanFreightRate } from '@/lib/api/freightRates';
import { todayIso } from '@/components/freight-rates/freightHelpers';

export type OceanExtractRow = {
  origin_country: string;
  pol: string;
  dest_country: string;
  pod: string;
  container: string;
  rate: number;
  currency: string;
  mode: 'FCL' | 'LCL';
  unit: 'Container' | 'RT';
  carrier: string;
  etd: string;
  via: string;
  transit_time: string;
  remarks: string;
  region: string;
  valid_from?: string;
  valid_to?: string;
  free_time?: string;
};

export type OceanExtractResult = {
  kind: 'single' | 'bulk';
  agent_name: string;
  agent_country: string;
  agent_contact: string;
  agent_email: string;
  agent_phone: string;
  origin_country: string;
  dest_country: string;
  valid_from: string;
  valid_to: string;
  remarks: string;
  pols: string[];
  split: boolean;
  rows: OceanExtractRow[];
  single: Partial<OceanFreightRate>;
  found: boolean;
};

export type AirExtractRow = {
  origin_country: string;
  origin_airport: string;
  dest_country: string;
  dest_airport: string;
  airline: string;
  min_charge: number | null;
  breaks: Record<string, number | null>;
  fsc: number | null;
  transit_time: string;
  frequency: string;
  via: string;
  remarks: string;
  currency: string;
};

export type AirExtractResult = {
  agent_name: string;
  agent_country: string;
  agent_contact: string;
  agent_email: string;
  agent_phone: string;
  valid_from: string;
  valid_to: string;
  rows: AirExtractRow[];
  found: boolean;
};

const COUNTRIES: Array<[RegExp, string]> = [
  [/\bunited kingdom\b|\buk\b|\bgreat britain\b|\bengland\b/i, 'United Kingdom'],
  [/\bchina\b|\bchine\b|\bprc\b/i, 'China'],
  [/\bindia\b/i, 'India'],
  [/\bgermany\b/i, 'Germany'],
  [/\bsingapore\b/i, 'Singapore'],
  [/\bunited states\b|\busa\b|\bu\.s\.a\b/i, 'United States'],
  [/\bunited arab emirates\b|\buae\b/i, 'United Arab Emirates'],
  [/\bnetherlands\b|\bholland\b/i, 'Netherlands'],
  [/\bbelgium\b/i, 'Belgium'],
  [/\bfrance\b/i, 'France'],
  [/\bitaly\b/i, 'Italy'],
  [/\bspain\b/i, 'Spain'],
  [/\bturkey\b|\btürkiye\b/i, 'Turkey'],
  [/\bsaudi(?: arabia)?\b|\bksa\b/i, 'Saudi Arabia'],
  [/\bjordan\b/i, 'Jordan'],
  [/\bvietnam\b/i, 'Vietnam'],
  [/\bthailand\b/i, 'Thailand'],
  [/\bmalaysia\b/i, 'Malaysia'],
  [/\bindonesia\b/i, 'Indonesia'],
  [/\bkorea\b/i, 'South Korea'],
  [/\bjapan\b/i, 'Japan'],
  [/\bhong kong\b/i, 'Hong Kong'],
  [/\btaiwan\b/i, 'Taiwan'],
  [/\baustralia\b/i, 'Australia'],
  [/\bcanada\b/i, 'Canada'],
  [/\bbrazil\b/i, 'Brazil'],
  [/\bsouth africa\b/i, 'South Africa'],
  [/\begypt\b/i, 'Egypt'],
  [/\bpakistan\b/i, 'Pakistan'],
  [/\bbangladesh\b/i, 'Bangladesh'],
];

const PORT_COUNTRY: Record<string, string> = {
  shanghai: 'China',
  ningbo: 'China',
  shenzhen: 'China',
  yantian: 'China',
  shekou: 'China',
  qingdao: 'China',
  tianjin: 'China',
  'tianjin xingang': 'China',
  xingang: 'China',
  shekou: 'China',
  xiamen: 'China',
  dalian: 'China',
  guangzhou: 'China',
  nansha: 'China',
  hongkong: 'Hong Kong',
  'hong kong': 'Hong Kong',
  nansha: 'China',
  felixstowe: 'United Kingdom',
  'london gateway': 'United Kingdom',
  southampton: 'United Kingdom',
  london: 'United Kingdom',
  'london gateway': 'United Kingdom',
  liverpool: 'United Kingdom',
  felixstove: 'United Kingdom',
  mumbai: 'India',
  'nhava sheva': 'India',
  nava: 'India',
  chennai: 'India',
  mundra: 'India',
  rotterdam: 'Netherlands',
  antwerp: 'Belgium',
  hamburg: 'Germany',
  bremerhaven: 'Germany',
  lehavre: 'France',
  'le havre': 'France',
  singapore: 'Singapore',
  chennai: 'India',
  mundra: 'Mundra' === 'Mundra' ? 'India' : 'India',
  'nhava sheva': 'India',
  jebelali: 'United Arab Emirates',
  'jebel ali': 'United Arab Emirates',
  jeddah: 'Saudi Arabia',
  dammam: 'Saudi Arabia',
  aqaba: 'Jordan',
};

const AIRPORT_COUNTRY: Record<string, string> = {
  PVG: 'China',
  SHA: 'China',
  PEK: 'China',
  PKX: 'China',
  CAN: 'China',
  SZX: 'China',
  TSN: 'China',
  NKG: 'China',
  XMN: 'China',
  TAO: 'China',
  CGO: 'China',
  CTU: 'China',
  CKG: 'China',
  MUC: 'Germany',
  CPH: 'Denmark',
  LGW: 'United Kingdom',
  HKG: 'Hong Kong',
  LHR: 'United Kingdom',
  LGW: 'United Kingdom',
  MAN: 'United Kingdom',
  STN: 'United Kingdom',
  BHX: 'United Kingdom',
  BOM: 'India',
  DEL: 'India',
  MAA: 'India',
  BLR: 'India',
  SIN: 'Singapore',
  DXB: 'United Arab Emirates',
  AUH: 'United Arab Emirates',
  FRA: 'Germany',
  AMS: 'Netherlands',
  CDG: 'France',
  JFK: 'United States',
  LAX: 'United States',
  ORD: 'United States',
  RUH: 'Saudi Arabia',
  JED: 'Saudi Arabia',
  AMM: 'Jordan',
};

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8,
  september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

function clean(t: string) {
  return String(t || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[°º"”″]/g, "'")
    .replace(/\b(20|40|45)\s*'?\s*:/g, "$1':")
    .replace(/\b407\b/g, '40')
    .replace(/\b0OCL\b/gi, 'OOCL')
    .replace(/FEUXSTOWE|FELIXSTOW\b/gi, 'FELIXSTOWE')
    .replace(/\bHAMM\b/g, 'HMM')
    .replace(/\b(\d{2,3})C\b/g, '$10')
    .replace(/£000\b/g, '4000')
    .replace(/\b£(\d)/g, '$1')
    .replace(/LONGDON/gi, 'LONDON')
    .replace(/\bDex\b/g, 'Dec')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => {
      let next = line.replace(/^\s*[|]+\s*/, '').replace(/\s*\|\s*/g, ' ');
      if (/\b(?:QD|SH|YT|NB|TJ|NS|FEX|SOU)\b/i.test(next) || /FEX\s*\/\s*SOU/i.test(next)) {
        next = next
          .replace(/\bNE\b/gi, 'NB')
          .replace(/\bTI\b/gi, 'TJ')
          .replace(/\bT\)/gi, 'TJ')
          .replace(/\bNT\b/gi, 'YT')
          .replace(/\bNST\b/gi, 'NS/YT');
      }
      return next;
    })
    .join('\n');
}

function iso(d: Date) {
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function plusDays(n: number) {
  return new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
}

function parseOneDate(raw: string): string {
  const s = raw.trim().replace(/(\d+)(st|nd|rd|th)/gi, '$1');
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})(?:\s+(\d{4}))?$/i);
  if (m && MONTHS[m[2].toLowerCase()] != null) {
    const year = m[3] ? Number(m[3]) : new Date().getFullYear();
    const d = new Date(year, MONTHS[m[2].toLowerCase()], Number(m[1]));
    if (!m[3] && d < new Date(todayIso())) d.setFullYear(year + 1);
    return iso(d);
  }
  m = s.match(/^([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/i);
  if (m && MONTHS[m[1].toLowerCase()] != null) {
    const year = m[3] ? Number(m[3]) : new Date().getFullYear();
    const d = new Date(year, MONTHS[m[1].toLowerCase()], Number(m[2]));
    if (!m[3] && d < new Date(todayIso())) d.setFullYear(year + 1);
    return iso(d);
  }
  return '';
}

function yearFor(month: number, day: number, yearRaw?: string) {
  const now = new Date();
  let year = yearRaw ? Number(yearRaw.length === 2 ? `20${yearRaw}` : yearRaw) : now.getFullYear();
  const d = new Date(year, month, day);
  if (!yearRaw && d.getTime() < now.getTime() - 180 * 864e5) d.setFullYear(year + 1);
  return iso(d);
}

function monthIndex(name: string) {
  return MONTHS[name.toLowerCase().slice(0, 3)] ?? MONTHS[name.toLowerCase()];
}

export function parseValidityRange(raw: string): { from: string; to: string } | null {
  const s = String(raw || '')
    .replace(/(\d+)(st|nd|rd|th)/gi, '$1')
    .replace(/valid(?:ity)?\s*:?\s*/i, '')
    .trim();
  let m = s.match(/(\d{1,2})\s*[-–]\s*(\d{1,2})\s+([A-Za-z]{3,9})(?:\s+(\d{4}))?/);
  if (m && monthIndex(m[3]) != null) {
    return { from: yearFor(monthIndex(m[3]), Number(m[1]), m[4]), to: yearFor(monthIndex(m[3]), Number(m[2]), m[4]) };
  }
  m = s.match(/(\d{1,2})\s+([A-Za-z]{3,9})(?:\s+(\d{4}))?\s*[-–]\s*(\d{1,2})\s+([A-Za-z]{3,9})(?:\s+(\d{4}))?/);
  if (m && monthIndex(m[2]) != null && monthIndex(m[5]) != null) {
    return {
      from: yearFor(monthIndex(m[2]), Number(m[1]), m[3]),
      to: yearFor(monthIndex(m[5]), Number(m[4]), m[6] || m[3]),
    };
  }
  m = s.match(/(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{1,2})\s+([A-Za-z]{3,9})/);
  if (m && monthIndex(m[2]) != null && monthIndex(m[4]) != null) {
    return { from: yearFor(monthIndex(m[2]), Number(m[1])), to: yearFor(monthIndex(m[4]), Number(m[3])) };
  }
  m = s.match(/\b(\d{1,2})\.(\d{1,2})\s*[-–]\s*(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?\b/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const c = Number(m[3]);
    const d = Number(m[4]);
    const monthFirst = b > 12 || (a <= 12 && c <= 12 && d > 12) || (a <= 12 && b <= 31 && c <= 12 && a !== b && b > 12);
    const fromMonth = b > 12 || (a <= 12 && b > 12) ? a : a > 12 ? b : b > 12 ? a : a;
    let fm = a;
    let fd = b;
    let tm = c;
    let td = d;
    if (b > 12 || d > 12) {
      fm = a;
      fd = b;
      tm = c;
      td = d;
    } else if (a > 12 || c > 12) {
      fm = b;
      fd = a;
      tm = d;
      td = c;
    } else {
      fm = b;
      fd = a;
      tm = d;
      td = c;
    }
    if (fm >= 1 && fm <= 12 && tm >= 1 && tm <= 12 && fd >= 1 && fd <= 31 && td >= 1 && td <= 31) {
      return { from: yearFor(fm - 1, fd, m[5]), to: yearFor(tm - 1, td, m[5]) };
    }
    void monthFirst;
    void fromMonth;
  }
  return null;
}

export function parseValidity(t: string): { from: string; to: string } {
  const text = clean(t);
  const ranged = parseValidityRange(text);
  if (ranged?.from && ranged?.to) return ranged;
  let from = '';
  let to = '';
  const range = text.match(
    /(?:valid(?:ity)?|effective)[^\n]{0,24}?(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9}(?:\s+\d{4})?)\s*(?:to|-|–|until|till|through)\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9}(?:\s+\d{4})?)/i,
  );
  if (range) {
    from = parseOneDate(range[1]);
    to = parseOneDate(range[2]);
  }
  if (!to) {
    const end = text.match(
      /(?:valid(?:ity)?(?:\s+(?:to|until|till|thru|through))?|until|till|before|expires?(?:\s+on)?)\s*:?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9}(?:\s+\d{4})?|[A-Za-z]{3,9}\s+\d{1,2}(?:,?\s+\d{4})?)/i,
    );
    if (end) to = parseOneDate(end[1]);
  }
  if (!from) {
    const start = text.match(
      /(?:valid(?:ity)?\s+from|effective(?:\s+from)?|from)\s*:?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9}\s+\d{4})/i,
    );
    if (start) from = parseOneDate(start[1]);
  }
  return { from: from || todayIso(), to: to || plusDays(30) };
}

function countryFrom(text: string, fallback = '') {
  let best: { i: number; name: string } | null = null;
  for (const [re, name] of COUNTRIES) {
    const m = re.exec(text);
    if (m && (best == null || m.index < best.i)) best = { i: m.index, name };
  }
  return best?.name || fallback;
}

function countryForPort(port: string, fallback = '') {
  const key = port.toLowerCase().replace(/[^a-z ]/g, '').trim();
  return PORT_COUNTRY[key] || fallback;
}

function normalizeCt(raw: string) {
  const v = raw.toUpperCase().replace(/\s+/g, '');
  if (/^20/.test(v)) return /HQ|HC/.test(v) ? '20HQ' : '20GP';
  if (/^40(HQ|HC|FT)?$/.test(v) || /^40(HQ|HC)/.test(v)) return v.includes('GP') ? '40GP' : '40HQ';
  if (/^40/.test(v)) return /HQ|HC/.test(v) ? '40HQ' : '40GP';
  if (/^45/.test(v)) return '45HC';
  return raw.trim();
}

function num(raw: string | number | null | undefined) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  const n = parseFloat(String(raw || '').replace(/,/g, '').replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

function splitCells(line: string) {
  if (line.includes('\t')) return line.split('\t').map((s) => s.trim());
  if (line.includes('|')) return line.split('|').map((s) => s.trim()).filter((s, i, a) => s || (i > 0 && i < a.length - 1));
  if ((line.match(/,/g) || []).length >= 2) return line.split(',').map((s) => s.trim());
  if (/\s{2,}/.test(line)) return line.trim().split(/\s{2,}/).map((s) => s.trim());
  return line.trim().split(/\s+/).map((s) => s.trim());
}

function detectAgent(t: string, agents: FreightAgent[]) {
  const lower = t.toLowerCase();
  const known = agents.find((a) => a.name && lower.includes(a.name.toLowerCase()));
  const email = t.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || '';
  const phone = t.match(/(?:\+|00)\d[\d\s().-]{7,}\d|\b(?:tel|phone|mobile)\s*:?\s*([+\d][\d\s().-]{7,}\d)/i)?.[0]?.replace(/^(?:tel|phone|mobile)\s*:?\s*/i, '').trim() || '';
  const contact =
    t.match(/(?:best regards|kind regards|regards|thanks)[,:\s]+([A-Z][A-Za-z .'-]{2,40})/i)?.[1]?.trim() ||
    t.match(/(?:contact|attn|attention)\s*:?\s*([A-Z][A-Za-z .'-]{2,40})/i)?.[1]?.trim() ||
    '';
  let name = known?.name || '';
  if (!name) {
    const from = t.match(/(?:^|\n)\s*(?:from|agent|company)\s*:?\s*([A-Z][A-Za-z0-9 &.'-]{2,60})/i);
    if (from) name = from[1].replace(/\s*<.*>/, '').trim();
  }
  if (!name) {
    const lead = t.match(/^\s*([A-Z][A-Za-z0-9 &.'-]{2,40})\s*:/);
    if (lead) name = lead[1].trim();
  }
  if (!name) {
    const first = t.split('\n').map((s) => s.trim()).find(Boolean) || '';
    if (
      /freight|logistics|cargo|shipping|lines/i.test(first) &&
      first.length < 60 &&
      !/special|rates?|advantage|competitive|updated|validity|quotation|quote/i.test(first)
    ) {
      name = first.replace(/\s+(ocean|air)?\s*rates?.*$/i, '').trim();
    }
  }
  if (/special|rates?|advantage|competitive|updated|validity|net-?net/i.test(name)) name = '';
  if (!name && email) {
    const domain = email.split('@')[1]?.split('.')[0] || '';
    if (domain && !/gmail|yahoo|outlook|hotmail|qq|163/.test(domain)) {
      name = domain.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }
  return {
    agent_name: name,
    agent_country: known?.country || '',
    agent_contact: known?.contact_person || contact,
    agent_email: known?.email || email,
    agent_phone: known?.phone || phone,
  };
}

function blankOceanRow(partial: Partial<OceanExtractRow> = {}): OceanExtractRow {
  return {
    origin_country: '',
    pol: '',
    dest_country: '',
    pod: '',
    container: '40HQ',
    rate: 0,
    currency: 'USD',
    mode: 'FCL',
    unit: 'Container',
    carrier: '',
    etd: '',
    via: '',
    transit_time: '',
    remarks: '',
    region: '',
    ...partial,
  };
}

function parseOceanMulti(t: string, meta: { oc: string; dc: string; currency: string; transit: string }) {
  const items: OceanExtractRow[] = [];
  let pod = '';
  let car = '';
  let mode: 'FCL' | 'LCL' = 'FCL';
  t.split(/\n/).forEach((l) => {
    const m = l.match(/^\s*(FCL|LCL)?\s*.*?(?:->|→|➔)\s*([A-Za-z][A-Za-z\/ .]*?)\s*(?:\(([^)]*)\))?\s*(?=$|USD|\$|\d)/i);
    if (m) {
      pod = m[2].trim();
      car = (m[3] || '').trim();
      if (m[1]) mode = m[1].toUpperCase() as 'FCL' | 'LCL';
    }
    if (!pod) return;
    for (const p of l.matchAll(/(?:USD|\$|EUR|GBP)?\s*(-?\d[\d,]*(?:\.\d+)?)\s*\/\s*(20\s*GP|40\s*GP|40\s*HQ|40\s*HC|45\s*HC|20DC|40DC|20|40)\b/gi)) {
      let c = p[2].replace(/\s/g, '').toUpperCase();
      if (c === '20' || c === '40') c += 'GP';
      items.push(
        blankOceanRow({
          origin_country: meta.oc,
          dest_country: meta.dc,
          pod,
          carrier: car,
          mode,
          container: normalizeCt(c),
          rate: num(p[1]),
          currency: meta.currency,
          transit_time: meta.transit,
          unit: mode === 'LCL' ? 'RT' : 'Container',
        }),
      );
    }
  });
  return items.filter((r) => Number.isFinite(r.rate));
}

function headerIndex(headers: string[], re: RegExp) {
  return headers.findIndex((h) => re.test(h));
}

function parseOceanTable(t: string, meta: { oc: string; dc: string; currency: string; transit: string }) {
  const lines = t.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const rows: OceanExtractRow[] = [];
  for (let i = 0; i < lines.length; i++) {
    const headers = splitCells(lines[i]).map((h) => h.toLowerCase());
    const looksHeader =
      headers.length >= 3 &&
      headers.some((h) => /pol|origin|loading|pod|dest|discharge|rate|freight|container|cbm/.test(h)) &&
      !/^carriers?$/.test(headers[0] || '');
    if (!looksHeader) continue;

    const iPol = headerIndex(headers, /pol|origin|loading|from/);
    const iPod = headerIndex(headers, /pod|dest|discharge|to\b/);
    const iCt = headerIndex(headers, /container|size|equip|vol|cbm/);
    const iRate = headerIndex(headers, /^(rate|price|freight|ocean|amount|usd)/) >= 0
      ? headerIndex(headers, /rate|price|freight|ocean|amount/)
      : headerIndex(headers, /rate|price|freight|amount/);
    const iCar = headerIndex(headers, /carrier|line|shipping/);
    const iDc = headerIndex(headers, /country/);
    const iTt = headerIndex(headers, /t\/t|transit|days/);
    const iVia = headerIndex(headers, /via|rout/);
    const iEtd = headerIndex(headers, /etd|sail|depart/);
    const iRem = headerIndex(headers, /remark|note/);
    const ctCols = headers
      .map((h, idx) => {
        const m = h.match(/\b(20|40|45)\s*(gp|hq|hc|dc|ft|')?\b/i) || h.match(/\b(20|40|45)(gp|hq|hc|dc)?\b/i);
        return m ? { idx, ct: normalizeCt(m[0]) } : null;
      })
      .filter(Boolean) as Array<{ idx: number; ct: string }>;

    if (iPol < 0 && iPod < 0 && !ctCols.length && iRate < 0) continue;

    for (let r = i + 1; r < lines.length; r++) {
      const cells = splitCells(lines[r]);
      if (cells.length < 2) break;
      const joined = cells.join(' ').toLowerCase();
      if (/pol|origin|loading/.test(joined) && /pod|dest|20|40/.test(joined)) break;
      const pol = String(iPol >= 0 ? cells[iPol] || '' : cells.find((c) => /[A-Za-z]{3,}/.test(c) && Number.isNaN(num(c))) || '').trim();
      const pod = String(iPod >= 0 ? cells[iPod] || '' : '').trim();
      const carrier = iCar >= 0 ? cells[iCar] || '' : '';
      const dc = iDc >= 0 ? cells[iDc] || meta.dc : meta.dc;
      const tt = iTt >= 0 ? cells[iTt] || meta.transit : meta.transit;
      if (ctCols.length) {
        ctCols.forEach(({ idx, ct }) => {
          const rate = num(cells[idx]);
          if (!Number.isFinite(rate) || (!pol && !pod)) return;
          rows.push(
            blankOceanRow({
              origin_country: meta.oc || countryForPort(pol),
              pol,
              dest_country: dc || countryForPort(pod),
              pod: pod || pol,
              container: ct,
              rate,
              currency: meta.currency,
              carrier,
              transit_time: /^\d+$/.test(tt) ? `${tt} days` : tt,
              via: iVia >= 0 ? cells[iVia] || '' : '',
              etd: iEtd >= 0 ? cells[iEtd] || '' : '',
              remarks: iRem >= 0 ? cells[iRem] || '' : '',
            }),
          );
        });
      } else {
        const rate = iRate >= 0 ? num(cells[iRate]) : num(cells.find((c) => Number.isFinite(num(c)) && Math.abs(num(c)) >= 20) || '');
        if (!Number.isFinite(rate) || (!pod && !pol)) continue;
        const container = iCt >= 0 ? cells[iCt] || '40HQ' : cells.find((c) => /\b(20|40|45)\s*(gp|hq|hc|dc)?\b/i.test(c)) || '40HQ';
        const lcl = /cbm|rt|lcl/i.test(container);
        rows.push(
          blankOceanRow({
            origin_country: meta.oc || countryForPort(pol),
            pol,
            dest_country: dc || countryForPort(pod),
            pod: pod || '',
            container: lcl ? container : normalizeCt(container),
            rate,
            currency: meta.currency,
            mode: lcl ? 'LCL' : 'FCL',
            unit: lcl ? 'RT' : 'Container',
            carrier,
            transit_time: /^\d+$/.test(tt) ? `${tt} days` : tt,
            via: iVia >= 0 ? cells[iVia] || '' : '',
            etd: iEtd >= 0 ? cells[iEtd] || '' : '',
            remarks: iRem >= 0 ? cells[iRem] || '' : '',
          }),
        );
      }
    }
    if (rows.length) break;
  }
  return rows;
}

function parseCarrierMatrix(t: string, meta: { oc: string; dc: string; currency: string; transit: string }) {
  const lines = t.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const rows: OceanExtractRow[] = [];
  for (let i = 0; i < lines.length; i++) {
    const cells = splitCells(lines[i]);
    const labeled = /^carriers?$/i.test(cells[0] || '');
    const carrierish = cells.filter((c) => /^(MSC|MAERSK|CMA|COSCO|ONE|HAPAG|EVERGREEN|HMM|OOCL|ZIM|PIL|YANG)/i.test(c));
    if (!labeled && carrierish.length < 2) continue;
    const carriers = labeled ? cells.slice(1) : cells.filter((c) => /[A-Za-z]/.test(c) && Number.isNaN(num(c)));
    for (let r = i + 1; r < lines.length; r++) {
      const row = splitCells(lines[r]);
      const ct = (row[0] || '').match(/\b(20|40|45)\s*(GP|HQ|HC|DC)?\b/i) || row.join(' ').match(/\b(20|40|45)\s*(GP|HQ|HC|DC)\b/i);
      if (!ct) {
        if (rows.length && !/\d/.test(lines[r])) break;
        continue;
      }
      const rateCells = labeled || ct.index === 0 ? row.slice(1) : row.filter((c) => Number.isFinite(num(c)));
      rateCells.forEach((cell, idx) => {
        const rate = num(cell);
        if (!Number.isFinite(rate)) return;
        rows.push(
          blankOceanRow({
            origin_country: meta.oc,
            dest_country: meta.dc,
            container: normalizeCt(ct[0]),
            rate,
            currency: meta.currency,
            carrier: carriers[idx] || '',
            transit_time: meta.transit,
          }),
        );
      });
    }
    if (rows.length) break;
  }
  return rows;
}

function parseOceanLoose(t: string, meta: { oc: string; dc: string; currency: string; transit: string }) {
  const rows: OceanExtractRow[] = [];
  const lines = t.split(/\n/);
  for (const line of lines) {
    const route = line.match(/([A-Za-z][A-Za-z .']{2,30}?)\s+(?:to|–|→|->)\s+([A-Za-z][A-Za-z .']{2,30})/i);
    const ctRates = [...line.matchAll(/\b(20|40|45)\s*(GP|HQ|HC|DC)?\b[^0-9\-]{0,12}(-?\d[\d,]*(?:\.\d+)?)/gi)];
    const slash = [...line.matchAll(/(-?\d[\d,]*(?:\.\d+)?)\s*\/\s*(20\s*GP|40\s*GP|40\s*HQ|40\s*HC|45\s*HC|20|40)\b/gi)];
    const carrier = line.match(/\b(MSC|MAERSK|CMA(?:\s*CGM)?|COSCO|ONE|HAPAG(?:[-\s]?LLOYD)?|EVERGREEN|YANG\s*MING|HMM|OOCL|ZIM|PIL)\b/i)?.[1] || '';
    if (ctRates.length && route) {
      ctRates.forEach((m) => {
        rows.push(
          blankOceanRow({
            origin_country: meta.oc || countryForPort(route[1]),
            pol: route[1].trim(),
            dest_country: meta.dc || countryForPort(route[2]),
            pod: route[2].trim(),
            container: normalizeCt(`${m[1]}${m[2] || 'GP'}`),
            rate: num(m[3]),
            currency: meta.currency,
            carrier,
            transit_time: meta.transit,
          }),
        );
      });
    } else if (slash.length && (route || /->|→/.test(line))) {
      slash.forEach((m) => {
        let c = m[2].replace(/\s/g, '').toUpperCase();
        if (c === '20' || c === '40') c += 'GP';
        rows.push(
          blankOceanRow({
            origin_country: meta.oc || (route ? countryForPort(route[1]) : ''),
            pol: route?.[1]?.trim() || '',
            dest_country: meta.dc || (route ? countryForPort(route[2]) : ''),
            pod: route?.[2]?.trim() || '',
            container: normalizeCt(c),
            rate: num(m[1]),
            currency: meta.currency,
            carrier,
            transit_time: meta.transit,
          }),
        );
      });
    }
  }

  // Column-style rate sheets: Carrier MSC MSC / 20GP 1850 1900 / 40HQ 2700 2650
  const carrierLine = t.match(/carrier[s]?\s*[:\-]?\s*([A-Za-z0-9 /,&-]{2,80})/i);
  const carriers = carrierLine ? carrierLine[1].split(/[\s,/]+/).filter((x) => /^[A-Za-z]/.test(x)) : [];
  for (const m of t.matchAll(/\b(20|40|45)\s*(GP|HQ|HC|DC)?\b[:\s]+((-?\d[\d,]*(?:\.\d+)?\s*){1,8})/gi)) {
    const rates = [...m[3].matchAll(/-?\d[\d,]*(?:\.\d+)?/g)].map((x) => num(x[0])).filter((n) => Number.isFinite(n));
    rates.forEach((rate, idx) => {
      rows.push(
        blankOceanRow({
          origin_country: meta.oc,
          dest_country: meta.dc,
          container: normalizeCt(`${m[1]}${m[2] || 'GP'}`),
          rate,
          currency: meta.currency,
          carrier: carriers[idx] || '',
          transit_time: meta.transit,
        }),
      );
    });
  }
  return rows.filter((r) => Number.isFinite(r.rate));
}

const PORT_ALIAS: Record<string, string> = {
  nb: 'Ningbo',
  ningbo: 'Ningbo',
  tj: 'Tianjin',
  t1: 'Tianjin',
  tl: 'Tianjin',
  tianjin: 'Tianjin',
  'tianjin xingang': 'Tianjin Xingang',
  xingang: 'Tianjin Xingang',
  qd: 'Qingdao',
  qingdao: 'Qingdao',
  sh: 'Shanghai',
  shanghai: 'Shanghai',
  yt: 'Yantian',
  yantian: 'Yantian',
  ns: 'Nansha',
  nansha: 'Nansha',
  sz: 'Shenzhen',
  shenzhen: 'Shenzhen',
  hk: 'Hong Kong',
  hongkong: 'Hong Kong',
  'hong kong': 'Hong Kong',
  fex: 'Felixstowe',
  felixstowe: 'Felixstowe',
  felixstove: 'Felixstowe',
  sou: 'Southampton',
  southampton: 'Southampton',
  'london gateway': 'London Gateway',
  lgw: 'London Gateway',
  'nhava sheva': 'Nhava Sheva',
  nhava: 'Nhava Sheva',
  mundra: 'Mundra',
  chennai: 'Chennai',
  mumbai: 'Mumbai',
};

function expandCarrier(raw: string) {
  const key = raw.replace(/\s+/g, ' ').trim().toUpperCase();
  const map: Record<string, string> = {
    MSK: 'Maersk',
    MAERSK: 'Maersk',
    HPL: 'Hapag-Lloyd',
    'HAPAG-LLOYD': 'Hapag-Lloyd',
    'HAPAG LLOYD': 'Hapag-Lloyd',
    CMA: 'CMA CGM',
    'CMA CGM': 'CMA CGM',
    MSC: 'MSC',
    HMM: 'HMM',
    OOCL: 'OOCL',
    SCI: 'SCI',
    EVERGREEN: 'Evergreen',
    COSCO: 'COSCO',
    ONE: 'ONE',
    EMC: 'Evergreen',
  };
  return map[key] || raw.trim();
}

function titlePort(raw: string, india = false) {
  const key = raw.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (key === 'ns' && india) return 'Nhava Sheva';
  if (PORT_ALIAS[key]) return PORT_ALIAS[key];
  if (!raw.trim()) return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function splitPlaces(raw: string, india = false) {
  return String(raw || '')
    .split(/\s*\/\s*/)
    .flatMap((part) => {
      const names = ['London Gateway', 'Felixstowe', 'Southampton', 'Nhava Sheva', 'Mundra'];
      const found = names.filter((name) => new RegExp(name, 'i').test(part));
      if (found.length >= 2) return found;
      return [titlePort(part, india)];
    })
    .filter(Boolean);
}

function expandOceanRows(rows: OceanExtractRow[], india = false) {
  const out: OceanExtractRow[] = [];
  rows.forEach((row) => {
    const pols = splitPlaces(row.pol, india || /india|nhava|mundra|chennai/i.test(`${row.origin_country} ${row.pol}`));
    const pods = splitPlaces(row.pod, false);
    const polList = pols.length ? pols : [row.pol];
    const podList = pods.length ? pods : [row.pod];
    polList.forEach((pol) => {
      podList.forEach((pod) => {
        out.push({
          ...row,
          pol,
          pod,
          origin_country: row.origin_country || countryForPort(pol),
          dest_country: row.dest_country || countryForPort(pod),
        });
      });
    });
  });
  return out;
}

function containerFromMark(size: string, kind = '') {
  const k = kind.toUpperCase();
  if (size === '20') return '20GP';
  if (size === '45') return '45HC';
  if (k.includes('HQ') || k.includes('HC')) return '40HQ';
  if (k === 'GP') return '40GP';
  if (size === '40') return '40GP';
  return normalizeCt(`${size}${kind || 'GP'}`);
}

function parseOceanBullets(t: string, meta: { oc: string; dc: string; currency: string; transit: string }) {
  const india = /\bindia\b|nhava|mundra|chennai/i.test(t);
  const lines = t.split('\n').map((l) => l.replace(/^[•\-\*\u2022]\s*/, '').trim()).filter(Boolean);
  const rows: OceanExtractRow[] = [];
  let pols: string[] = [];
  const origin = meta.oc || (india ? 'India' : '');
  const dest = meta.dc || (/\buk\b|united kingdom/i.test(t) ? 'United Kingdom' : '');

  for (const line of lines) {
    const heading = line.match(/^(?:\d+\.\s*)?([A-Za-z][A-Za-z0-9 /.-]{1,60})$/);
    if (
      heading &&
      !/\d{3,}/.test(line) &&
      !/rate|freight|advantage|valid|term|subject|competitive/i.test(line) &&
      /nhava|mundra|chennai|shanghai|ningbo|sheva|qingdao|yantian|shenzhen|tianjin|nansha|xingang/i.test(heading[1])
    ) {
      pols = splitPlaces(heading[1], india);
      continue;
    }
    if (!/\b(?:20|40|45)\s*['’]?\s*(?:GP|HQ|HC|DC)?/i.test(line)) continue;
    if (!/(?:USD|EUR|GBP|\$)\s*[\d,]+/i.test(line)) continue;

    const carrierMatch = line.match(
      /\b(OOCL|SCI|EVERGREEN|COSCO|MAERSK|MSK|MSC|HAPAG(?:[-\s]?LLOYD)?|HPL|CMA(?:\s*CGM)?|ONE|HMM|ZIM|PIL|YANG\s*MING)\b/i,
    );
    if (!carrierMatch) continue;
    const carrier = expandCarrier(carrierMatch[1]);
    const after = line.slice((carrierMatch.index || 0) + carrierMatch[0].length);
    const podMatch = after.match(/^\s*[-–:]\s*(.+?)(?::|\s+(?:20|40|45)\s*['’]?)/);
    const pods = splitPlaces(podMatch?.[1] || '', india);
    const rateRe =
      /(20|40|45)\s*['’]?\s*(GP|HQ|HC|DC)?\s*:?\s*(?:(USD|EUR|GBP|\$)\s*)?([\d,]+(?:\.\d+)?)((?:\s*\+\s*(?:(?:USD|EUR|GBP)\s*)?[\d,.]+)+)?/gi;
    for (const m of line.matchAll(rateRe)) {
      const rate = num(m[4]);
      if (!Number.isFinite(rate)) continue;
      const currency = (m[3] || meta.currency || 'USD').replace('$', 'USD').toUpperCase();
      const extra = (m[5] || '').trim();
      const polList = pols.length ? pols : [''];
      const podList = pods.length ? pods : [''];
      polList.forEach((pol) => {
        podList.forEach((pod) => {
          rows.push(
            blankOceanRow({
              origin_country: origin || countryForPort(pol),
              pol,
              dest_country: dest || countryForPort(pod),
              pod,
              container: containerFromMark(m[1], m[2] || ''),
              rate,
              currency: currency === '$' ? 'USD' : currency,
              carrier,
              transit_time: meta.transit,
              remarks: extra ? `Extras ${extra}` : /\bnet-?net\b/i.test(t) ? 'Net-net' : '',
            }),
          );
        });
      });
    }
  }
  return rows;
}

function cellsOf(line: string) {
  if (line.includes('\t')) return line.split('\t').map((s) => s.trim());
  return [];
}

function headerKey(h: string) {
  return h.toLowerCase().replace(/['’]/g, '').replace(/\s+/g, ' ').trim();
}

function findCol(headers: string[], re: RegExp) {
  return headers.findIndex((h) => re.test(h));
}

function parseOceanGrid(t: string, meta: { oc: string; dc: string; currency: string; transit: string }) {
  const lines = t.split('\n');
  const rows: OceanExtractRow[] = [];
  const polFromTitle =
    t.match(/(?:POL|起运港)[^\n:：]*[:：]?\s*([A-Za-z][A-Za-z/ ,]+?)(?:,|\n|$)/i)?.[1] ||
    t.match(/Yantian\s*\/\s*Nansha\s*\/\s*Hong\s*Kong\s*\/\s*Shekou/i)?.[0] ||
    '';

  for (let i = 0; i < lines.length; i++) {
    const first = cellsOf(lines[i]);
    if (first.length < 3) continue;
    const joined = first.map(headerKey).join(' ');
    const next = cellsOf(lines[i + 1] || '');
    const headerish =
      (/pol/.test(joined) && /pod/.test(joined)) ||
      (/destination/.test(joined) && /rate/.test(joined)) ||
      (/pod/.test(joined) && /pol/.test(joined));
    if (!headerish) continue;

    let headers = first.map(headerKey);
    let dataStart = i + 1;
    if (next.length && next.some((c) => /20|40|45/.test(c) && /gp|hq|hc|'|ft/i.test(c))) {
      headers = headers.map((h, idx) => (next[idx] ? headerKey(next[idx]) : h));
      dataStart = i + 2;
    }

    const iPol = findCol(headers, /^pol$|origin|loading/);
    const iPod = findCol(headers, /^pod$|destination|discharge/);
    const iCar = findCol(headers, /carrier|line/);
    const iCountry = findCol(headers, /^country$/);
    const iCur = findCol(headers, /currency|curr/);
    const iVal = findCol(headers, /valid|etd|validity/);
    const iEtd = findCol(headers, /etd/);
    const iSvc = findCol(headers, /service|routing/);
    const iRem = findCol(headers, /surcharge|remark|incl/);
    const ctCols = headers
      .map((h, idx) => {
        const m = h.match(/(20|40|45)\s*(gp|hq|hc|dc)?/);
        if (!m) return null;
        const container = containerFromMark(m[1], m[2] || (m[1] === '40' && /hq|hc/.test(h) ? 'HQ' : m[1] === '40' ? 'GP' : ''));
        return { idx, ct: container };
      })
      .filter(Boolean) as Array<{ idx: number; ct: string }>;

    if (!ctCols.length) continue;

    let lastPol = '';
    let lastPod = '';
    let lastCar = '';
    for (let r = dataStart; r < lines.length; r++) {
      const cells = cellsOf(lines[r]);
      if (!cells.length) {
        if (rows.length) break;
        continue;
      }
      if (cells.some((c) => /terms|conditions|subject to/i.test(c))) break;
      const polRaw = (iPol >= 0 ? cells[iPol] : '') || lastPol || polFromTitle;
      const podRaw = (iPod >= 0 ? cells[iPod] : '') || lastPod;
      const carrier = (iCar >= 0 ? cells[iCar] : '') || lastCar;
      if (iPol >= 0 && cells[iPol]) lastPol = cells[iPol];
      else if (!iPol && polFromTitle) lastPol = polFromTitle;
      if (iPod >= 0 && cells[iPod]) lastPod = cells[iPod];
      if (iCar >= 0 && cells[iCar]) lastCar = cells[iCar];
      if (!polRaw && !podRaw) continue;

      const validityCell = (iVal >= 0 ? cells[iVal] : '') || cells.find((c) => parseValidityRange(c)) || '';
      const range = parseValidityRange(validityCell) || parseValidityRange(lines[r]);
      const currency = ((iCur >= 0 ? cells[iCur] : '') || meta.currency || 'USD').toUpperCase();
      const destCountry = (iCountry >= 0 ? cells[iCountry] : '') || meta.dc;
      const etd = iEtd >= 0 ? cells[iEtd] || '' : '';
      const free = etd.match(/DND\s*(\d+)/i)?.[1] || '';
      const via = iSvc >= 0 ? cells[iSvc] || '' : '';
      const remarks = iRem >= 0 ? cells[iRem] || '' : '';

      let added = false;
      ctCols.forEach(({ idx, ct }) => {
        const raw = cells[idx] || '';
        if (!raw || /^nil$|^\/$|^-$/i.test(raw)) return;
        const rate = num(raw);
        if (!Number.isFinite(rate) || rate <= 0) return;
        added = true;
        rows.push(
          blankOceanRow({
            origin_country: meta.oc || countryForPort(titlePort(polRaw.split('/')[0] || '')) || (/china/i.test(t) ? 'China' : ''),
            pol: polRaw,
            dest_country: destCountry || countryForPort(titlePort(podRaw.split('/')[0] || '')),
            pod: podRaw,
            container: ct,
            rate,
            currency: /EUR|USD|GBP/.test(currency) ? currency : meta.currency,
            carrier: carrier ? expandCarrier(carrier) : '',
            etd: free ? '' : etd,
            via,
            transit_time: meta.transit,
            remarks,
            valid_from: range?.from,
            valid_to: range?.to,
            free_time: free || undefined,
          }),
        );
      });
      if (!added && rows.length && !/\d/.test(lines[r])) break;
    }
    if (rows.length) break;
  }
  return rows;
}

function parseOceanOcrGrouped(t: string, meta: { oc: string; dc: string; currency: string; transit: string }) {
  type Cand = { pol: string; rates: number[]; from?: string; to?: string; pod: string; index: number };
  const cands: Cand[] = [];
  let pendingPod = '';
  const lines = t.split('\n');
  const foundPods: Array<{ index: number; pod: string }> = [];
  lines.forEach((raw, index) => {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (/FELIXSTOWE\s*\/\s*SOUTHAMPTON/i.test(line)) foundPods.push({ index, pod: 'Felixstowe/Southampton' });
    else if (/LONDON GATEWAY/i.test(line) && !/\bHPL\b|\bMSK\b|\bCMA\b/i.test(line)) foundPods.push({ index, pod: 'London Gateway' });
    const pol = line.match(/\b(SHENZHEN|SHANGHAI|NINGBO|QINGDAO|TIANJIN XINGANG|YANTIAN|NANSHA)\b/i)?.[1];
    const rates = [...line.matchAll(/\b(\d{3,5})\b/g)].map((m) => Number(m[1])).filter((n) => n >= 500 && n <= 20000);
    if (!pol || rates.length < 3) return;
    const range = parseValidityRange(line);
    cands.push({ pol, rates: rates.slice(0, 3), from: range?.from, to: range?.to, pod: pendingPod, index });
  });
  if (foundPods.length < 1 || cands.length < 3) return [];
  const rows: OceanExtractRow[] = [];
  cands.forEach((cand) => {
    const nextPod = foundPods.find((p) => p.index >= cand.index) || foundPods[foundPods.length - 1];
    const pod = cand.pod || nextPod?.pod || '';
    if (!pod) return;
    ['20GP', '40GP', '40HQ'].forEach((container, rateIdx) => {
      rows.push(
        blankOceanRow({
          origin_country: meta.oc || 'China',
          pol: cand.pol,
          dest_country: meta.dc || 'United Kingdom',
          pod,
          container,
          rate: cand.rates[rateIdx],
          currency: meta.currency,
          valid_from: cand.from,
          valid_to: cand.to,
        }),
      );
    });
  });
  return rows;
}

function parseOceanSpacedTables(t: string, meta: { oc: string; dc: string; currency: string; transit: string }) {
  const rows: OceanExtractRow[] = [];
  let lastPod = '';
  const carrierNames = 'CMA(?:\\s*CGM)?|MSK|MSC|HPL|HMM|MAERSK|COSCO|ONE|OOCL|EVERGREEN|HAPAG(?:-LLOYD)?';
  for (const rawLine of t.split('\n')) {
    const line = rawLine.replace(/[|\t]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const range = parseValidityRange(line);
    const coded = line.match(
      new RegExp(
        `^([A-Z0-9][A-Z0-9/ ]*?)\\s+(FELIXSTOWE\\s*/\\s*SOUTHAMPTON|FEX\\s*/\\s*SOU|LONDON GATEWAY|FELIXSTOWE|SOUTHAMPTON)\\s+(${carrierNames})\\s+(\\d[\\d,]*)\\s+(\\d[\\d,]*)\\s+(\\d[\\d,]*)`,
        'i',
      ),
    );
    if (coded) {
      const rates = [coded[4], coded[5], coded[6]].map(num);
      const cts = ['20GP', '40GP', '40HQ'];
      rates.forEach((rate, idx) => {
        if (!Number.isFinite(rate)) return;
        rows.push(
          blankOceanRow({
            origin_country: meta.oc || 'China',
            pol: coded[1],
            dest_country: meta.dc || 'United Kingdom',
            pod: coded[2],
            container: cts[idx],
            rate,
            currency: meta.currency,
            carrier: expandCarrier(coded[3]),
            valid_from: range?.from,
            valid_to: range?.to,
          }),
        );
      });
      continue;
    }
    const grouped = line.match(
      /^(FELIXSTOWE\s*\/\s*SOUTHAMPTON|LONDON GATEWAY|FELIXSTOWE|SOUTHAMPTON)\s+([A-Za-z][A-Za-z ]+?)\s+(\d[\d,]*)\s+(\d[\d,]*)\s+(\d[\d,]*)/i,
    );
    const cont = line.match(/^([A-Za-z][A-Za-z ]+?)\s+(\d[\d,]*)\s+(\d[\d,]*)\s+(\d[\d,]*)(?:\s+(.+))?$/);
    const use = grouped
      ? { pod: grouped[1], pol: grouped[2], rates: [grouped[3], grouped[4], grouped[5]] }
      : cont && lastPod && /shenzhen|shanghai|ningbo|qingdao|tianjin|xingang|yantian|nansha/i.test(cont[1])
        ? { pod: lastPod, pol: cont[1], rates: [cont[2], cont[3], cont[4]] }
        : null;
    if (!use) continue;
    lastPod = use.pod;
    const cts = ['20GP', '40GP', '40HQ'];
    use.rates.map(num).forEach((rate, idx) => {
      if (!Number.isFinite(rate)) return;
      rows.push(
        blankOceanRow({
          origin_country: meta.oc || 'China',
          pol: use.pol,
          dest_country: meta.dc || 'United Kingdom',
          pod: use.pod,
          container: cts[idx],
          rate,
          currency: meta.currency,
          valid_from: range?.from,
          valid_to: range?.to,
        }),
      );
    });
  }
  return rows;
}

function parsePols(t: string) {
  const pm = t.match(/POLs?\s*:\s*([^\n]+)/i);
  if (pm) return pm[1].split(/[,;/]/).map((s) => s.replace(/\./g, '').trim()).filter(Boolean);
  const listed = t.match(/(?:main\s+(?:base\s+)?ports?|loading ports?)\s*[:\-]?\s*([A-Za-z ,;/]+)/i);
  if (listed && /,/.test(listed[1])) {
    return listed[1].split(/[,;/]/).map((s) => s.trim()).filter((s) => s.length > 2);
  }
  return [];
}

export function extractOceanRates(raw: string, agents: FreightAgent[] = []): OceanExtractResult {
  const t = clean(raw);
  const validity = { ...parseValidity(t) };
  const agent = detectAgent(t, agents);
  const originGuess =
    countryFrom((t.match(/\b(?:from|origin|ex)\b\s+([A-Za-z ]{2,40})/i)?.[1] || '').split(/\bto\b/i)[0]) ||
    countryFrom(t.match(/\b(china|chine|india|germany|singapore|uae)\b/i)?.[1] || '') ||
    '';
  const destGuess =
    countryFrom((t.match(/\b(?:to|destination)\b\s+([A-Za-z ]{2,40})/i)?.[1] || '').split(/[,.\n]/)[0]) ||
    (/\bto\s+UK\b|\bto\s+United Kingdom\b/i.test(t) ? 'United Kingdom' : '');
  const currency = (t.match(/\b(USD|EUR|GBP)\b/i)?.[1] || 'USD').toUpperCase();
  const transit = t.match(/(\d+)\s*[-–]\s*(\d+)\s*days/i)
    ? `${t.match(/(\d+)\s*[-–]\s*(\d+)\s*days/i)![1]}–${t.match(/(\d+)\s*[-–]\s*(\d+)\s*days/i)![2]} days`
    : t.match(/transit[^\d]{0,12}(\d+)\s*days/i)
      ? `${t.match(/transit[^\d]{0,12}(\d+)\s*days/i)![1]} days`
      : '';
  const meta = { oc: originGuess, dc: destGuess, currency, transit };
  const pols = parsePols(t);
  const remarks = /all-in/i.test(t) ? 'All-in, port to port' : '';

  const tableRows = parseOceanTable(t, meta);
  const matrixRows = parseCarrierMatrix(t, meta);
  const multiRows = parseOceanMulti(t, meta);
  const looseRows = parseOceanLoose(t, meta);
  const bulletRows = parseOceanBullets(t, meta);
  const gridRows = parseOceanGrid(t, meta);
  const spacedRows = parseOceanSpacedTables(t, meta);
  const ocrGroupedRows = gridRows.length ? [] : parseOceanOcrGrouped(t, meta);
  const specialized = [bulletRows, gridRows, spacedRows, ocrGroupedRows].sort((a, b) => b.length - a.length)[0] || [];
  const collected = specialized.length
    ? specialized
    : multiRows.length
      ? multiRows
      : matrixRows.length
        ? matrixRows
        : tableRows.length
          ? tableRows
          : looseRows;
  const seen = new Set<string>();
  let rows = collected.filter((r) => {
    const key = `${r.pol}|${r.pod}|${r.container}|${r.rate}|${r.carrier}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const defaultPol =
    pols[0] ||
    t.match(/\bPOL\s*:?\s*([A-Za-z][A-Za-z .'-]{2,30})/i)?.[1]?.trim() ||
    ( /main\s+(?:base\s+)?ports/i.test(t) ? `${originGuess || 'China'} Main Ports` : '');
  const defaultPod =
    t.match(/\bPOD\s*:?\s*([A-Za-z][A-Za-z .'-]{2,30})/i)?.[1]?.trim() ||
    (/\bUK\b|United Kingdom/i.test(t) ? 'Felixstowe' : '');

  const india = /\bindia\b|nhava|mundra|chennai/i.test(t);
  rows = expandOceanRows(
    rows.map((r) => ({
      ...r,
      pol: r.pol || defaultPol,
      pod: r.pod || defaultPod,
      origin_country: r.origin_country || originGuess || countryForPort(r.pol || defaultPol) || (india ? 'India' : ''),
      dest_country:
        r.dest_country && r.dest_country !== originGuess
          ? r.dest_country
          : destGuess || countryForPort(r.pod || defaultPod) || r.dest_country,
      carrier: r.carrier ? expandCarrier(r.carrier) : r.carrier,
    })),
    india,
  );
  const seenAfter = new Set<string>();
  rows = rows.filter((r) => {
    const key = `${r.pol}|${r.pod}|${r.container}|${r.rate}|${r.carrier}|${r.valid_to || ''}`;
    if (seenAfter.has(key)) return false;
    seenAfter.add(key);
    return Boolean(r.pol || r.pod) && (r.mode === 'LCL' || r.rate < 0 || r.rate >= 80);
  });
  const dated = rows.find((r) => r.valid_to);
  if (dated?.valid_to) {
    validity.from = dated.valid_from || validity.from;
    validity.to = dated.valid_to;
  }

  const single = extractOceanSingle(t, agents, { originGuess, destGuess, currency, transit, validity, agent, defaultPol, defaultPod });

  const airLike = /air\s*freight|airfreight|\bA\/F\b|\/\s*kg\b|USD\s*\d+(?:\.\d+)?\s*\/\s*kg/i.test(t);
  if (!rows.length && !airLike && (single.pol || single.pod || single.rate != null)) {
    const fallback = blankOceanRow({
      origin_country: String(single.origin_country || ''),
      pol: String(single.pol || ''),
      dest_country: String(single.dest_country || ''),
      pod: String(single.pod || ''),
      container: String(single.container || '40HQ'),
      rate: Number(single.rate || 0),
      currency: String(single.currency || 'USD'),
      mode: (single.mode as 'FCL' | 'LCL') || 'FCL',
      unit: (single.unit as 'Container' | 'RT') || 'Container',
      carrier: String(single.carrier || ''),
      transit_time: String(single.transit_time || ''),
      remarks: String(single.remarks || ''),
    });
    if ((fallback.pol || fallback.pod) && (fallback.mode === 'LCL' || fallback.rate < 0 || fallback.rate >= 80)) {
      rows = [fallback];
    }
  } else if (rows.length === 1 && single.pol && single.pod && !/main\s+ports/i.test(String(single.pol))) {
    rows = [
      {
        ...rows[0],
        pol: String(single.pol),
        pod: String(single.pod),
        origin_country: String(single.origin_country || rows[0].origin_country),
        dest_country: String(single.dest_country || rows[0].dest_country),
        container: String(single.container || rows[0].container),
        rate: Number(single.rate ?? rows[0].rate),
        carrier: String(single.carrier || rows[0].carrier),
      },
    ];
  }

  const useful = rows.some((r) => Number.isFinite(r.rate) && r.rate !== 0 && (r.pol || r.pod || r.container));
  return {
    kind: rows.length > 1 || pols.length > 1 ? 'bulk' : 'single',
    ...agent,
    origin_country: originGuess || rows[0]?.origin_country || String(single.origin_country || ''),
    dest_country: destGuess || rows[0]?.dest_country || String(single.dest_country || ''),
    valid_from: validity.from,
    valid_to: String(single.valid_to || validity.to),
    remarks,
    pols,
    split: pols.length > 1,
    rows: useful ? rows : [],
    single,
    found: useful || Boolean(single.pol || single.pod || single.rate),
  };
}

function extractOceanSingle(
  t: string,
  agents: FreightAgent[],
  ctx: {
    originGuess: string;
    destGuess: string;
    currency: string;
    transit: string;
    validity: { from: string; to: string };
    agent: ReturnType<typeof detectAgent>;
    defaultPol: string;
    defaultPod: string;
  },
): Partial<OceanFreightRate> {
  const d: Partial<OceanFreightRate> = {
    mode: /lcl|cbm|\/\s*rt/i.test(t) ? 'LCL' : 'FCL',
    unit: /lcl|cbm|\/\s*rt/i.test(t) ? 'RT' : 'Container',
    currency: ctx.currency,
    route_type: 'Port to Port',
    container: '40HQ',
    valid_from: ctx.validity.from,
    valid_to: ctx.validity.to,
    received_at: todayIso(),
    origin_country: ctx.originGuess,
    dest_country: ctx.destGuess,
    agent_name: ctx.agent.agent_name,
    transit_time: ctx.transit || null,
  };
  let m: RegExpMatchArray | null;
  if ((m = t.match(/\bfrom\s+([A-Za-z][A-Za-z .']+?)\s+to\s+([A-Za-z][A-Za-z .']+?)(?=[,.\n;]|\s+\d|\s+(?:20|40|45)|$)/i))) {
    d.pol = m[1].trim();
    d.pod = m[2].trim();
  } else if ((m = t.match(/\b([A-Za-z][A-Za-z .']{1,28}?)\s+(?:to|–|→)\s+([A-Za-z][A-Za-z .']{1,28})/i))) {
    d.pol = m[1].trim();
    d.pod = m[2].trim();
  }
  if (!d.pol && ctx.defaultPol) d.pol = ctx.defaultPol;
  if (!d.pod && ctx.defaultPod) d.pod = ctx.defaultPod;
  if ((m = t.match(/\b(20|40|45)\s*(GP|HQ|HC|DC)\b/i))) d.container = m[1] + m[2].toUpperCase();
  const labeled = t.match(/(?:rate|freight|ocean)\s*:?\s*(?:USD|EUR|GBP|\$)?\s*(-?\d[\d,]*(?:\.\d+)?)/i);
  const nums = [...t.matchAll(/(?:USD|EUR|GBP|\$)\s*(-?\d[\d,]*(?:\.\d+)?)|\b(-?\d[\d,]{2,6}(?:\.\d+)?)\s*(?:USD|EUR|GBP)/gi)];
  if (labeled) d.rate = num(labeled[1]);
  else if (nums[0]) d.rate = num(nums[0][1] || nums[0][2]);
  else {
    const loose = [...t.matchAll(/\b(-?\d{3,5}(?:\.\d+)?)\b/g)].map((x) => num(x[1])).filter((n) => n >= 20 && n < 20000);
    if (loose[0] != null) d.rate = loose[0];
  }
  if ((m = t.match(/(\d+)\s*days?\s*free|free\s*time\s*:?\s*(\d+)/i))) d.free_time = String(Number(m[1] || m[2]));
  if ((m = t.match(/\b(MSC|MAERSK|CMA(?:\s*CGM)?|COSCO|ONE|HAPAG(?:[-\s]?LLOYD)?|EVERGREEN|YANG\s*MING|HMM|OOCL|ZIM)\b/i))) {
    d.carrier = m[1];
  }
  if (!d.origin_country && d.pol) d.origin_country = countryForPort(d.pol);
  if (!d.dest_country && d.pod) d.dest_country = countryForPort(d.pod);
  const ag = agents.find((a) => t.toLowerCase().includes(a.name.toLowerCase()));
  if (ag) {
    d.agent_name = ag.name;
    if (!d.origin_country) d.origin_country = ag.country || '';
  }
  return d;
}

function emptyBreaks(): Record<string, number | null> {
  return { N: null, '45': null, '100': null, '300': null, '500': null, '1000': null };
}

function airportFrom(raw: string) {
  const text = String(raw || '').toUpperCase();
  const paren = text.match(/\(([A-Z]{3})\)/);
  if (paren) return paren[1];
  const code = text.match(/\b([A-Z]{3})\b/);
  return code?.[1] || '';
}

function parseAirQuotes(t: string): AirExtractRow[] {
  const rows: AirExtractRow[] = [];
  const lines = t.split('\n');
  const over100 = /over\s*100\s*kgs?/i.test(t);
  let pendingWeight = '';

  const upsert = (partial: AirExtractRow, weight: string, rate: number, flat: boolean) => {
    let row = rows.find(
      (r) => r.origin_airport === partial.origin_airport && r.dest_airport === partial.dest_airport && r.airline === partial.airline,
    );
    if (!row) {
      row = partial;
      rows.push(row);
    }
    if (weight === '45') row.breaks['45'] = rate;
    else if (weight === '100') row.breaks['100'] = rate;
    else if (weight === '300') row.breaks['300'] = rate;
    else if (weight === '500') row.breaks['500'] = rate;
    else if (weight === '1000') row.breaks['1000'] = rate;
    else if (flat) {
      row.breaks['100'] = rate;
      row.breaks['300'] = row.breaks['300'] ?? rate;
      row.breaks['500'] = row.breaks['500'] ?? rate;
      row.breaks['1000'] = row.breaks['1000'] ?? rate;
    } else {
      row.breaks['100'] = rate;
    }
    if (!row.transit_time && partial.transit_time) row.transit_time = partial.transit_time;
    if (!row.frequency && partial.frequency) row.frequency = partial.frequency;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const weightHit = line.match(/\+\s*(45|100|300|500|1,?000)\s*kgs?/i);
    if (weightHit) pendingWeight = weightHit[1].replace(',', '');
    const rateHit =
      line.match(/(?:USD|EUR|GBP|\$)\s*([\d.]+)\s*\/\s*kg/i) ||
      line.match(/A\/F\s*:?\s*(?:USD|EUR|GBP|\$)?\s*([\d.]+)\s*\/\s*kg/i);
    if (!rateHit) continue;
    const rate = num(rateHit[1]);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 80) continue;

    let end = i + 1;
    while (end < lines.length && end < i + 6 && !/^\s*[•\-*]/.test(lines[end]) && !/(?:USD|EUR|GBP|\$)\s*[\d.]+\s*\/\s*kg/i.test(lines[end])) {
      end++;
    }
    const window = lines.slice(Math.max(0, i - 4), end).join(' ');
    const route =
      line.match(/\b([A-Z]{3})\s*[-–]\s*(?:\([A-Z]{3}\)\s*[-–]\s*)?([A-Z]{3})\b/) ||
      window.match(/\b([A-Z]{3})\s*[-–]\s*(?:\([A-Z]{3}\)\s*[-–]\s*)?([A-Z]{3})\b/);
    if (!route) continue;
    const via = window.match(/\(([A-Z]{3})\)/)?.[1] || '';
    const airline = (
      window.match(/(?:carrier|airline)\s*:?\s*([A-Z0-9/]{2,16})/i)?.[1] ||
      window.match(/\bby\s+([A-Z0-9]{2}(?:\s*\/\s*[A-Z0-9]{2})*)/i)?.[1] ||
      ''
    )
      .replace(/\s+/g, '')
      .toUpperCase();
    const ol = route[1].toUpperCase();
    const dl = route[2].toUpperCase();
    upsert(
      {
        origin_country: AIRPORT_COUNTRY[ol] || '',
        origin_airport: ol,
        dest_country: AIRPORT_COUNTRY[dl] || '',
        dest_airport: dl,
        airline,
        min_charge: null,
        breaks: emptyBreaks(),
        fsc: null,
        transit_time: window.match(/(?:T\/T|TT)\s*:?\s*(\d+\s*days?)/i)?.[1] || '',
        frequency: /\bdaily\b/i.test(window) ? 'Daily' : '',
        via,
        remarks: [/all in/i.test(window) ? 'All-in' : '', over100 && !pendingWeight ? 'Over 100kg' : '', window.match(/based on\s*1\s*:\s*\d+/i)?.[0] || '']
          .filter(Boolean)
          .join(' · '),
        currency: (line.match(/\b(USD|EUR|GBP)\b/i)?.[1] || 'USD').toUpperCase(),
      },
      pendingWeight,
      rate,
      over100 && !pendingWeight && !/\+\s*\d+\s*kgs?/i.test(lines.slice(Math.max(0, i - 2), i + 1).join(' ')),
    );
    pendingWeight = '';
  }
  return rows.filter((r) => r.origin_airport && r.dest_airport && Object.values(r.breaks).some((v) => v != null));
}

function parseAirDensityTable(t: string): AirExtractRow[] {
  const lines = t.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const headerIdx = lines.findIndex((l, idx) => {
    const blob = `${l} ${lines[idx + 1] || ''}`;
    return /100\s*kgs?/i.test(blob) && /300\s*kgs?/i.test(blob) && /500\s*kgs?/i.test(blob);
  });
  if (headerIdx < 0) return [];

  type Draft = AirExtractRow & { density: string };
  const drafts: Draft[] = [];
  let ol = '';
  let dl = '';
  let airline = '';
  let routing = '';
  let schedule = '';
  let transit = '';

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/above rates|subject to|pertinent details|notes?:/i.test(line) && drafts.length) break;
    const cells = line.includes('\t') ? line.split('\t').map((s) => s.trim()) : [];
    const codes = [...line.toUpperCase().matchAll(/\(([A-Z]{3})\)/g)].map((m) => m[1]);
    if (codes[0] && /[A-Za-z]/.test(line) && (/\(/.test(line) || cells.length > 3)) {
      ol = codes[0] || ol;
      if (codes[1]) dl = codes[1];
    }
    const routeCodes = line.toUpperCase().match(/\b([A-Z]{3})\s*[-–]\s*(?:\(?[A-Z]{3}\)?\s*[-–]\s*)?([A-Z]{3})\b/);
    const routeAll = [...line.toUpperCase().matchAll(/\b([A-Z]{3})\b/g)].map((m) => m[1]);
    if (routeCodes) {
      ol = routeCodes[1];
      const parts = line.toUpperCase().match(/[A-Z]{3}/g) || [];
      if (parts.length >= 2) {
        const routePart = line.toUpperCase().match(/[A-Z]{3}(?:\s*[-–/]\s*\(?[A-Z]{3}\)?){1,4}/)?.[0] || '';
        const routeList = routePart.match(/[A-Z]{3}/g) || [];
        if (routeList.length >= 2) {
          ol = routeList[0];
          dl = routeList[routeList.length - 1];
        }
      }
      routing = line.match(/[A-Z]{3}[-–(A-Z)/ ]+[A-Z]{3}(?:\([^)]*\))?/i)?.[0] || routing;
    }
    if (cells.length) {
      const dep = cells.find((c) => /\([A-Z]{3}\)/i.test(c) || /^[A-Z]{3}$/.test(c));
      const arr = cells.filter((c) => /\([A-Z]{3}\)/i.test(c) || /^[A-Z]{3}$/.test(c));
      if (arr[0] && /\(/.test(arr[0])) ol = airportFrom(arr[0]) || ol;
      if (arr[1] && /\(/.test(arr[1])) dl = airportFrom(arr[1]) || dl;
      const airCell = cells.find((c) => /^[A-Z0-9]{2}(?:\s*\/\s*[A-Z0-9]{2})+$/i.test(c) || /^[A-Z0-9]{2}$/.test(c));
      if (airCell && !/^(KG|USD)$/i.test(airCell)) airline = airCell.replace(/\s+/g, '');
      const routeCell = cells.find((c) => /[A-Z]{3}\s*[-–]/.test(c) || /^direct$/i.test(c));
      if (routeCell) routing = routeCell;
      const sched = cells.find((c) => /^(daily|d\d+|d[0-9]+)$/i.test(c));
      if (sched) schedule = sched;
      const tt = cells.find((c) => /\d+\s*-?\s*\d*\s*days?/i.test(c));
      if (tt) transit = tt;
      void dep;
      void routeAll;
    } else {
      const airText = line.match(/\b([A-Z0-9]{2}(?:\s*\/\s*[A-Z0-9]{2})+)\b/) || line.match(/\b(CA|CZ|CK|MU|JL|AI|BA|SQ|QR|EK|LH|TK)\b/);
      if (airText) airline = airText[1].replace(/\s+/g, '');
      const sched = line.match(/\b(Daily|D\d+)\b/i);
      if (sched) schedule = sched[1];
      const tt = line.match(/\b(\d+\s*-\s*\d+\s*days?|\d+\s*days?)\b/i);
      if (tt) transit = tt[1];
      if (/direct/i.test(line)) routing = routing || 'Direct';
    }

    const density = line.match(/general tariff|no constraint|1\s*cbm\s*[>≥<]\s*\d+/i)?.[0] || '';
    if (!density && !/\d+\.\d+/.test(line)) continue;
    const cleaned = line
      .replace(/1\s*cbm\s*[>≥>]\s*\d+/gi, ' ')
      .replace(/\$/g, ' ')
      .replace(/\b\d+\s*-\s*\d+\s*days?\b/gi, ' ')
      .replace(/\b\d+\s*days?\b/gi, ' ')
      .replace(/\bD\d+\b/gi, ' ');
      const nums = [...cleaned.matchAll(/\b\d+(?:\.\d+)?\b/g)]
      .map((m) => Number(m[0]))
      .map((n) => (n >= 100 && n < 1000 ? n / 100 : n))
      .filter((n) => n > 0 && n < 40);
    if (nums.length < 3) continue;
    const rates = nums.slice(-4);
    while (rates.length < 4) rates.unshift(rates[0]);
    const breaks = emptyBreaks();
    breaks['100'] = rates[0] ?? null;
    breaks['300'] = rates[1] ?? rates[0] ?? null;
    breaks['500'] = rates[2] ?? null;
    breaks['1000'] = rates[3] ?? null;
    const routeList = (routing.replace(/\([^)]*\)/g, ' ').replace(/\b(DAILY|DAYS?)\b/gi, ' ').match(/\b[A-Z]{3}\b/gi) || []).map((c) =>
      c.toUpperCase(),
    );
    if (routeList.length >= 2 && !/^direct$/i.test(routing)) {
      ol = routeList[0];
      dl = routeList[routeList.length - 1];
    } else if (!ol || !dl) {
      const pair = routing.match(/([A-Z]{3}).*?([A-Z]{3})\s*$/i);
      if (pair) {
        ol = ol || pair[1].toUpperCase();
        dl = dl || pair[2].toUpperCase();
      }
    }
    if (!ol || !dl) continue;
    drafts.push({
      origin_country: AIRPORT_COUNTRY[ol] || '',
      origin_airport: ol,
      dest_country: AIRPORT_COUNTRY[dl] || '',
      dest_airport: dl,
      airline,
      min_charge: null,
      breaks,
      fsc: null,
      transit_time: transit,
      frequency: schedule,
      via: routing,
      remarks: density,
      currency: 'USD',
      density,
    });
  }

  const groups = new Map<string, Draft[]>();
  drafts.forEach((row) => {
    const key = `${row.origin_airport}|${row.dest_airport}|${row.airline}`;
    const list = groups.get(key) || [];
    list.push(row);
    groups.set(key, list);
  });
  return [...groups.values()].map((list) => {
    const chosen = list.find((r) => /general tariff|no constraint/i.test(r.density)) || list[0];
    const { density, ...row } = chosen;
    return { ...row, remarks: density || row.remarks };
  });
}

function parseAirTable(t: string) {
  const lines = t.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const rows: AirExtractRow[] = [];
  for (let i = 0; i < lines.length; i++) {
    const headers = splitCells(lines[i]).map((h) => h.toLowerCase());
    const hasBreak = headers.some((h) => /(?:^|[^0-9])(n|45|100|300|500|1000|kg|min)/.test(h));
    const hasLane = headers.some((h) => /origin|dest|from|to|airport|airline|pol|pod/.test(h));
    if (!hasBreak && !hasLane) continue;
    const iOl = headerIndex(headers, /origin|from|aol|apt/);
    const iDl = headerIndex(headers, /dest|to\b|aod/);
    const iAl = headerIndex(headers, /airline|carrier|flight/);
    const iMin = headerIndex(headers, /min/);
    const iFsc = headerIndex(headers, /fsc|fuel/);
    const iTt = headerIndex(headers, /transit|t\/t/);
    const iFq = headerIndex(headers, /freq/);
    const brIdx: Record<string, number> = {};
    headers.forEach((h, idx) => {
      if (/(^|[^0-9])n\b|<\s*45|\bnormal\b/.test(h)) brIdx.N = idx;
      else if (/\+?\s*45/.test(h) && !/450/.test(h)) brIdx['45'] = idx;
      else if (/\+?\s*100/.test(h) && !/1000/.test(h)) brIdx['100'] = idx;
      else if (/\+?\s*300/.test(h)) brIdx['300'] = idx;
      else if (/\+?\s*500/.test(h)) brIdx['500'] = idx;
      else if (/\+?\s*1000|\+?\s*1,?000/.test(h)) brIdx['1000'] = idx;
    });
    if (!Object.keys(brIdx).length && iOl < 0) continue;
    for (let r = i + 1; r < lines.length; r++) {
      const cells = splitCells(lines[r]);
      if (cells.length < 2) break;
      const pair = lines[r].match(/\b([A-Z]{3})\b.*\b([A-Z]{3})\b/);
      const ol = String(iOl >= 0 ? cells[iOl] || '' : pair?.[1] || '').toUpperCase();
      const dl = String(iDl >= 0 ? cells[iDl] || '' : pair?.[2] || '').toUpperCase();
      if (!ol && !dl) continue;
      const breaks = emptyBreaks();
      Object.entries(brIdx).forEach(([k, idx]) => {
        const v = num(cells[idx]);
        breaks[k] = Number.isFinite(v) ? v : null;
      });
      if (!Object.values(breaks).some((v) => v != null)) {
        const numsOnRow = cells.map(num).filter((n) => Number.isFinite(n) && n > 0 && n < 50);
        ['N', '45', '100', '300', '500', '1000'].forEach((k, idx) => {
          if (numsOnRow[idx] != null) breaks[k] = numsOnRow[idx];
        });
      }
      if (!Object.values(breaks).some((v) => v != null)) continue;
      rows.push({
        origin_country: AIRPORT_COUNTRY[ol] || '',
        origin_airport: ol,
        dest_country: AIRPORT_COUNTRY[dl] || '',
        dest_airport: dl,
        airline: iAl >= 0 ? cells[iAl] || '' : '',
        min_charge: iMin >= 0 && Number.isFinite(num(cells[iMin])) ? num(cells[iMin]) : null,
        breaks,
        fsc: iFsc >= 0 && Number.isFinite(num(cells[iFsc])) ? num(cells[iFsc]) : null,
        transit_time: iTt >= 0 ? cells[iTt] || '' : '',
        frequency: iFq >= 0 ? cells[iFq] || '' : '',
        via: '',
        remarks: '',
        currency: 'USD',
      });
    }
    if (rows.length) break;
  }
  return rows;
}

function parseAirBlock(block: string) {
  const rows: AirExtractRow[] = [];
  {
    const pair =
      block.match(/\b([A-Z]{3})\s*(?:-|–|—|to|→|\/)\s*([A-Z]{3})\b/) ||
      block.match(/\b(?:from|origin|aol)\s*:?\s*([A-Z]{3}).{0,40}?(?:to|dest|aod)\s*:?\s*([A-Z]{3})/i);
    const breaks = emptyBreaks();
    const take = (re: RegExp, key: string) => {
      const m = block.match(re);
      if (m) breaks[key] = num(m[1]);
    };
    take(/(?:<\s*45|\bN\b|normal|under\s*45)[^\d\-]{0,12}(-?\d+(?:\.\d+)?)/i, 'N');
    take(/(?:\+\s*45|(?<!<)\b45\s*kg)[^\d\-]{0,12}(-?\d+(?:\.\d+)?)/i, '45');
    take(/(?:\+\s*100|\b100\s*kg)[^\d\-]{0,12}(-?\d+(?:\.\d+)?)/i, '100');
    take(/(?:\+\s*300|\b300\s*kg)[^\d\-]{0,12}(-?\d+(?:\.\d+)?)/i, '300');
    take(/(?:\+\s*500|\b500\s*kg)[^\d\-]{0,12}(-?\d+(?:\.\d+)?)/i, '500');
    take(/(?:\+\s*1,?000|\b1000\s*kg)[^\d\-]{0,12}(-?\d+(?:\.\d+)?)/i, '1000');
    if (!Object.values(breaks).some((v) => v != null)) return rows;
    const ol = (pair?.[1] || '').toUpperCase();
    const dl = (pair?.[2] || '').toUpperCase();
    const min = block.match(/(?:min(?:imum)?(?:\s*charge)?)\s*:?\s*(-?\d+(?:\.\d+)?)/i);
    const fsc = block.match(/(?:fsc|fuel(?:\s*surcharge)?)\s*:?\s*(-?\d+(?:\.\d+)?)/i);
    rows.push({
      origin_country: AIRPORT_COUNTRY[ol] || countryFrom(block),
      origin_airport: ol,
      dest_country: AIRPORT_COUNTRY[dl] || '',
      dest_airport: dl,
      airline: block.match(/\b(?:airline|carrier)\s*:?\s*([A-Z0-9]{2,3}|[A-Za-z][A-Za-z ]{2,20})/i)?.[1]?.trim() || '',
      min_charge: min ? num(min[1]) : null,
      breaks,
      fsc: fsc ? num(fsc[1]) : null,
      transit_time: block.match(/(\d+\s*[-–]\s*\d+\s*days|\d+\s*days)/i)?.[1] || '',
      frequency: block.match(/\b(daily|weekly|mon(?:day)?(?:\s*\/\s*[A-Za-z]+)*)/i)?.[1] || '',
      via: block.match(/\bvia\s*:?\s*([A-Za-z0-9 ,/-]{2,30})/i)?.[1] || '',
      remarks: '',
      currency: (block.match(/\b(USD|EUR|GBP)\b/i)?.[1] || 'USD').toUpperCase(),
    });
  }
  return rows;
}

function parseAirLoose(t: string) {
  const normalized = t.replace(/<\s*45\s*/gi, '<45 ').replace(/<45(\d\.\d+)/g, '<45 $1');
  const chunks = normalized.split(/\n{2,}|\n(?=\s*[A-Z]{3}\s*(?:-|–|to|→|\/))/);
  const fromParts = chunks.flatMap((chunk) => parseAirBlock(chunk)).filter((r) => r.origin_airport && r.dest_airport);
  if (fromParts.length) return fromParts;
  return parseAirBlock(normalized);
}

export function extractAirRates(raw: string, agents: FreightAgent[] = []): AirExtractResult {
  const t = clean(raw);
  const validity = parseValidity(t);
  const agent = detectAgent(t, agents);
  const tableRows = parseAirTable(t);
  const looseRows = parseAirLoose(t);
  const quoteRows = parseAirQuotes(t);
  const densityRows = parseAirDensityTable(t);
  const picked = densityRows.length ? densityRows : quoteRows.length ? quoteRows : tableRows.length ? tableRows : looseRows;
  const stop = new Set(['NIL', 'ENS', 'USD', 'EUR', 'THE', 'AND', 'FOR', 'ALL', 'NET', 'DAY', 'FOB', 'CYY', 'AEM', 'OND', 'PSF']);
  const rows = picked.filter(
    (r, i, arr) =>
      r.origin_airport.length >= 3 &&
      r.dest_airport.length >= 3 &&
      !stop.has(r.origin_airport) &&
      !stop.has(r.dest_airport) &&
      Object.values(r.breaks).some((v) => v != null && Number(v) > 0 && Number(v) < 30) &&
      arr.findIndex((x) => `${x.origin_airport}|${x.dest_airport}|${x.airline}` === `${r.origin_airport}|${r.dest_airport}|${r.airline}`) === i,
  );
  return {
    ...agent,
    valid_from: validity.from,
    valid_to: validity.to,
    rows,
    found: rows.length > 0,
  };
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

export async function ocrFreightImages(files: Blob[], onProgress?: (msg: string) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  const parts: string[] = [];
  try {
    for (let i = 0; i < files.length; i++) {
      onProgress?.(`Reading screenshot ${i + 1} of ${files.length}…`);
      const prepared = await prepareOcrImage(files[i]);
      const candidates: string[] = [];
      const readImage = async (image: Blob) => {
        await worker.setParameters({
          tessedit_pageseg_mode: '6' as import('tesseract.js').PSM,
          preserve_interword_spaces: '1',
        });
        const result = await worker.recognize(image, {}, { text: true, tsv: true });
        if (result.data?.text) candidates.push(result.data.text);
        if (result.data?.tsv) candidates.push(tableTextFromTsv(result.data.tsv));
      };
      await readImage(prepared);
      const firstFound = candidates.some((text) => extractOceanRates(text).rows.length || extractAirRates(text).rows.length);
      if (!firstFound) await readImage(files[i]);
      const ranked = candidates
        .map((text) => text.trim())
        .filter(Boolean)
        .map((text) => ({
          text,
          score:
            extractOceanRates(text).rows.length * 4 +
            extractAirRates(text).rows.length * 4 +
            Math.min(text.length, 2000) / 2000,
        }))
        .sort((a, b) => b.score - a.score);
      const best = ranked[0];
      if (best?.text) parts.push(best.text);
    }
  } finally {
    await worker.terminate();
  }
  return parts.join('\n\n');
}

async function prepareOcrImage(file: Blob): Promise<Blob> {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = bmp.width < 1800 ? Math.min(4, Math.max(2, 1800 / Math.max(bmp.width, 1))) : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const dark = sum / (data.length / 4) < 120;
    for (let i = 0; i < data.length; i += 4) {
      let g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (dark) g = 255 - g;
      g = Math.max(0, Math.min(255, (g - 128) * 1.35 + 128));
      data[i] = data[i + 1] = data[i + 2] = g;
    }
    ctx.putImageData(pixels, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    bmp.close();
    return blob || file;
  } catch {
    return file;
  }
}

function tableTextFromTsv(tsv: string) {
  const words = tsv
    .split('\n')
    .slice(1)
    .map((line) => line.split('\t'))
    .filter((cols) => cols.length >= 12 && cols[0] === '5' && cols[11]?.trim())
    .map((cols) => ({
      text: cols[11].trim(),
      left: Number(cols[6]),
      top: Number(cols[7]),
      width: Number(cols[8]),
      height: Number(cols[9]),
    }));
  if (!words.length) return '';
  words.sort((a, b) => a.top - b.top || a.left - b.left);
  const lines: Array<typeof words> = [];
  for (const word of words) {
    const mid = word.top + word.height / 2;
    const line = lines.find((item) => Math.abs(item[0].top + item[0].height / 2 - mid) < Math.max(10, word.height * 0.7));
    if (line) line.push(word);
    else lines.push([word]);
  }
  return lines
    .map((line) => {
      line.sort((a, b) => a.left - b.left);
      let out = line[0].text;
      for (let i = 1; i < line.length; i++) {
        const gap = line[i].left - (line[i - 1].left + line[i - 1].width);
        out += `${gap > Math.max(16, line[i].height * 1.15) ? '\t' : ' '}${line[i].text}`;
      }
      return out;
    })
    .join('\n');
}
