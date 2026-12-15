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
  single: Record<string, never>;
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

function text(value: unknown) {
  return value == null ? '' : String(value).trim();
}

function num(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(String(value).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function dateValue(value: unknown) {
  const raw = text(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
}

/** Prefer valid_from; sheets that only show Effective Date map into validity from. */
function validityFrom(source: Record<string, unknown>) {
  return (
    dateValue(source.valid_from) ||
    dateValue(source.validity_from) ||
    dateValue(source.effective_date) ||
    dateValue(source.effective_from) ||
    dateValue(source.Effective_Date) ||
    ''
  );
}

function validityTo(source: Record<string, unknown>) {
  return (
    dateValue(source.valid_to) ||
    dateValue(source.validity_to) ||
    dateValue(source.effective_to) ||
    dateValue(source.valid_until) ||
    ''
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function listOf(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    const values = Object.values(value as Record<string, unknown>);
    if (values.length && values.every((item) => item && typeof item === 'object' && !Array.isArray(item))) return values;
  }
  return [];
}

function rowsFrom(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  const data = asRecord(value);
  for (const key of ['rows', 'rates', 'ocean_rates', 'air_rates', 'items', 'lines', 'data']) {
    const list = listOf(data[key]);
    if (list.length) return list;
  }
  if (data.result) {
    const nested = rowsFrom(data.result);
    if (nested.length) return nested;
  }
  return [];
}

export function parseModelJson(raw: string) {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(trimmed) as unknown;
}

export function normalizeOceanResult(value: unknown): OceanExtractResult {
  const data = Array.isArray(value) ? {} : asRecord(value);
  const source = Array.isArray(value) ? data : Object.keys(asRecord(data.result)).length ? { ...asRecord(data.result), ...data } : data;
  const rows = rowsFrom(value).map((item) => {
    const row = asRecord(item);
    const mode: 'FCL' | 'LCL' = text(row.mode).toUpperCase() === 'LCL' ? 'LCL' : 'FCL';
    return {
      origin_country: text(row.origin_country),
      pol: text(row.pol),
      dest_country: text(row.dest_country),
      pod: text(row.pod),
      container: text(row.container),
      rate: num(row.rate) ?? 0,
      currency: text(row.currency) || 'USD',
      mode,
      unit: (mode === 'LCL' ? 'RT' : 'Container') as 'Container' | 'RT',
      carrier: text(row.carrier),
      etd: text(row.etd),
      via: text(row.via),
      transit_time: text(row.transit_time),
      remarks: text(row.remarks),
      region: text(row.region),
      valid_from: validityFrom(row) || undefined,
      valid_to: validityTo(row) || undefined,
      free_time: text(row.free_time) || undefined,
    };
  });
  const pols = [...new Set(rows.map((row) => row.pol).filter(Boolean))];
  return {
    kind: rows.length === 1 ? 'single' : 'bulk',
    agent_name: text(source.agent_name),
    agent_country: text(source.agent_country),
    agent_contact: text(source.agent_contact),
    agent_email: text(source.agent_email),
    agent_phone: text(source.agent_phone),
    origin_country: text(source.origin_country) || rows[0]?.origin_country || '',
    dest_country: text(source.dest_country) || rows[0]?.dest_country || '',
    valid_from: validityFrom(source) || rows.find((row) => row.valid_from)?.valid_from || '',
    valid_to: validityTo(source) || rows.find((row) => row.valid_to)?.valid_to || '',
    remarks: text(source.remarks),
    pols,
    split: false,
    rows,
    single: {},
    found: rows.length > 0,
  };
}

export function normalizeAirResult(value: unknown): AirExtractResult {
  const data = Array.isArray(value) ? {} : asRecord(value);
  const source = Object.keys(asRecord(data.result)).length ? { ...asRecord(data.result), ...data } : data;
  const rows = rowsFrom(value).map((item) => {
    const row = asRecord(item);
    const breaksIn = asRecord(row.breaks);
    const breaks: Record<string, number | null> = {
      N: num(breaksIn.N ?? breaksIn.n ?? row.n),
      '45': num(breaksIn['45'] ?? breaksIn.p45 ?? row.p45),
      '100': num(breaksIn['100'] ?? breaksIn.p100 ?? row.p100),
      '300': num(breaksIn['300'] ?? breaksIn.p300 ?? row.p300),
      '500': num(breaksIn['500'] ?? breaksIn.p500 ?? row.p500),
      '1000': num(breaksIn['1000'] ?? breaksIn.p1000 ?? row.p1000),
    };
    const columns = Array.isArray(row.columns) ? row.columns : [];
    if (columns.length) {
      columns.forEach((item) => {
        const col = asRecord(item);
        const header = text(col.header || col.label).toUpperCase();
        const amount = num(col.amount ?? col.rate);
        if (amount == null || !header) return;
        if (/1000/.test(header)) breaks['1000'] = amount;
        else if (/500/.test(header)) breaks['500'] = amount;
        else if (/300/.test(header)) breaks['300'] = amount;
        else if (/100/.test(header)) breaks['100'] = amount;
        else if (/45/.test(header) && !/</.test(header)) breaks['45'] = amount;
        else if (/<\s*45|UNDER\s*45|\bN\b/.test(header)) breaks.N = amount;
      });
    }
    const via = text(row.via);
    const routeCodes = via.toUpperCase().match(/\b[A-Z]{3}\b/g) || [];
    return {
      origin_country: text(row.origin_country),
      origin_airport: (routeCodes.length >= 2 && routeCodes[0] ? routeCodes[0] : text(row.origin_airport)).toUpperCase(),
      dest_country: text(row.dest_country),
      dest_airport: (routeCodes.length >= 2 && routeCodes[routeCodes.length - 1] ? routeCodes[routeCodes.length - 1] : text(row.dest_airport)).toUpperCase(),
      airline: text(row.airline),
      min_charge: num(row.min_charge ?? row.min),
      breaks,
      fsc: num(row.fsc),
      transit_time: text(row.transit_time),
      frequency: text(row.frequency),
      via: text(row.via),
      remarks: text(row.remarks),
      currency: text(row.currency) || text(source.currency) || 'USD',
    };
  });
  return {
    agent_name: text(source.agent_name),
    agent_country: text(source.agent_country),
    agent_contact: text(source.agent_contact),
    agent_email: text(source.agent_email),
    agent_phone: text(source.agent_phone),
    valid_from: validityFrom(source),
    valid_to: validityTo(source),
    rows,
    found: rows.length > 0,
  };
}

export function oceanExtractPrompt() {
  return `You extract ocean freight rates from an agent email, pasted table, or screenshot.
Return JSON only, with this shape:
{"agent_name":"","agent_country":"","agent_contact":"","agent_email":"","agent_phone":"","origin_country":"","dest_country":"","valid_from":"","valid_to":"","remarks":"","rows":[{"origin_country":"","pol":"","dest_country":"","pod":"","container":"","rate":0,"currency":"USD","mode":"FCL","carrier":"","etd":"","via":"","transit_time":"","remarks":"","region":"","valid_from":"","valid_to":"","free_time":""}]}
Read every visible ocean rate in the text and in every screenshot. Create one row for each port pair and container size or LCL band.
Keep port names and abbreviations as written when the full name is not shown.
If the origin place is written but individual ports are not named, put that origin place in pol.
If a destination port is not named, put the destination place that is written, such as UK, in pod.
rate is a number. Keep negative rates negative. Do not invent rates, ports, carriers, agents, or dates that are not present.
Dates must be YYYY-MM-DD when the source gives a full date. If the year is not shown, leave the date empty.
If the sheet has only an Effective Date (or Effective From) and no end date, put that date in valid_from (validity from). Leave valid_to empty unless an expiry or valid-to date is shown. Copy the same effective date onto each row when the column applies to every line.
mode is FCL or LCL. currency is the code shown, or USD when none is shown.
If one origin list applies to several destinations, repeat the origin on each row.
Return compact JSON.
Ignore air freight rows. If no ocean rates are present, return the same shape with an empty rows array.`;
}

export function airExtractPrompt() {
  return `You extract air freight rates from an agent email, pasted table, or screenshot.
Return JSON only, with this shape:
{"agent_name":"","agent_country":"","agent_contact":"","agent_email":"","agent_phone":"","valid_from":"","valid_to":"","currency":"USD","rows":[{"origin_country":"","origin_airport":"","dest_country":"","dest_airport":"","airline":"","min_charge":null,"breaks":{"N":null,"45":null,"100":null,"300":null,"500":null,"1000":null},"columns":[{"header":"","amount":null}],"fsc":null,"transit_time":"","frequency":"","via":"","remarks":"","currency":"USD"}]}
For every rate column, add one columns item with the header exactly as shown and the number under that header.
Read every visible air rate in the text and in every table or screenshot.
origin_airport is the departure airport and dest_airport is the arrival airport.
AOL or a departure column is the origin. AOD or an arrival column is the destination.
Always fill dest_airport when the arrival airport is shown on the row or in the destination column for that group of rows. Always fill origin_airport when the departure airport is shown.
If routing starts with an airport code, that first code is the origin and the last airport code is the destination. Put that routing text in via.
Use airport codes when they are shown.
Put the numeric per-kg rates in breaks on every row, including a general tariff row. Do not leave breaks empty when the rate numbers are visible.
breaks.N is the per-kg rate under 45 kg. breaks.45 is the +45 kg rate.
When the headers are 100KG, 300KG, 500KG and 1000KG, or 100KGS, 300KGS, 500KGS and 1000KGS, put those columns in breaks.100, breaks.300, breaks.500 and breaks.1000. Do not shift those columns into breaks.45.
If a density table has several bands for the same lane, return one row per density band and put the band in remarks.
If a quote gives one per-kg rate for shipments over 100 kg, put that rate in breaks.100. Also copy it to heavier breaks only when the quote says the same rate applies to those weights.
If the columns are +45, +100 and +300, put those values in breaks.45, breaks.100 and breaks.300.
Do not invent rates, airports, airlines, agents, or dates that are not present.
Dates must be YYYY-MM-DD when the source gives a full date. If the year is not shown, leave the date empty.
If the sheet has only an Effective Date (or Effective From) and no end date, put that date in valid_from (validity from). Leave valid_to empty unless an expiry or valid-to date is shown.
Ignore ocean freight rows. If no air rates are present, return the same shape with an empty rows array.
Return compact JSON.`;
}
