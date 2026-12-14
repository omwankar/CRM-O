'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createAirRate,
  createFreightAgent,
  createOceanRate,
  deleteAirRate,
  deleteFreightAgent,
  deleteOceanRate,
  getFreightRates,
  importAirRates,
  importOceanRates,
  updateAirRate,
  updateFreightAgent,
  updateOceanRate,
  type AirFreightRate,
  type FreightAgent,
  type OceanFreightRate,
} from '@/lib/api/freightRates';
import {
  OCEAN_CSV_HEADER,
  WEIGHT_BREAKS,
  avatarColor,
  avatarInitials,
  buildAirLanes,
  buildOceanLanes,
  ctKey,
  fmtDate,
  matchText,
  money,
  parseCsv,
  rateStatus,
  todayIso,
} from '@/components/freight-rates/freightHelpers';
import { FreightRateIntake } from '@/components/freight-rates/FreightRateIntake';
import {
  airRowsToPayload,
  extractFreightWithLlm,
  oceanRowsToPayload,
  type AirExtractResult,
  type AirExtractRow,
  type OceanExtractResult,
  type OceanExtractRow,
} from '@/components/freight-rates/freightExtract';

type Module = null | 'ocean' | 'air';
type OceanTab = 'dashboard' | 'register' | 'compare' | 'agents' | 'imports' | 'form' | 'bulk';
type AirTab = 'adash' | 'areg' | 'agents' | 'aform' | 'abulk';

function dateOnly(value?: string | null) {
  if (!value) return '';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="av" style={{ background: avatarColor(name) }}>
      {avatarInitials(name)}
    </span>
  );
}

function Stats({
  items,
}: {
  items: Array<[string, number, string, ('ok' | 'warn' | 'bad')?]>;
}) {
  return (
    <div className="stats">
      {items.map(([label, value, note, tone]) => (
        <div key={label} className={`stat ${tone || ''}`}>
          <span>{label}</span>
          <b>{value}</b>
          <span>{note}</span>
        </div>
      ))}
    </div>
  );
}

export function FreightRatesApp() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['freight-rates'],
    queryFn: getFreightRates,
    staleTime: 30_000,
  });

  const agents = data?.agents || [];
  const ocean = data?.ocean || [];
  const air = data?.air || [];

  const [mod, setMod] = useState<Module>(null);
  const [oceanTab, setOceanTab] = useState<OceanTab>('dashboard');
  const [airTab, setAirTab] = useState<AirTab>('adash');
  const [q, setQ] = useState('');
  const [fCt, setFCt] = useState('');
  const [fAg, setFAg] = useState('');
  const [fSt, setFSt] = useState('');
  const [rv, setRv] = useState<'lane' | 'table'>('lane');
  const [lm, setLm] = useState<'FCL' | 'LCL'>('FCL');
  const [laneKey, setLaneKey] = useState('');
  const [showExp, setShowExp] = useState(false);
  const [fOc, setFOc] = useState('');
  const [fCr, setFCr] = useState('');
  const [cmp, setCmp] = useState({ pol: '', pod: '', ct: '' });
  const [bestOceanQ, setBestOceanQ] = useState('');
  const [bestAirQ, setBestAirQ] = useState('');
  const [draft, setDraft] = useState<Partial<OceanFreightRate> | null>(null);
  const [airDraft, setAirDraft] = useState<Partial<AirFreightRate> | null>(null);
  const [emailTxt, setEmailTxt] = useState('');
  const [airTxt, setAirTxt] = useState('');
  const [extractBusy, setExtractBusy] = useState(false);
  const [extractStatus, setExtractStatus] = useState('');
  const [oceanBulk, setOceanBulk] = useState<(OceanExtractResult & { nag: string }) | null>(null);
  const [airBulk, setAirBulk] = useState<(AirExtractResult & { nag: string }) | null>(null);
  const [impTxt, setImpTxt] = useState('');
  const [impAg, setImpAg] = useState('');
  const [impNag, setImpNag] = useState('');
  const [impOc, setImpOc] = useState('China');
  const [impMode, setImpMode] = useState<'FCL' | 'LCL'>('FCL');
  const [impFrom, setImpFrom] = useState(todayIso());
  const [impTo, setImpTo] = useState(new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10));
  const [newAgent, setNewAgent] = useState({ name: '', country: '', contact_person: '', email: '', phone: '' });
  const [editingAgent, setEditingAgent] = useState<FreightAgent | null>(null);
  const [aq, setAq] = useState('');
  const [aAg, setAAg] = useState('');
  const [aAl, setAAl] = useState('');
  const [aLane, setALane] = useState('');
  const [aExp, setAExp] = useState(false);

  const invalidate = () => qc.invalidateQueries({ queryKey: ['freight-rates'] });

  const saveOceanMut = useMutation({
    mutationFn: async () => {
      if (!draft) throw new Error('No draft');
      const payload = {
        agent_name: String(draft.agent_name || ''),
        route_type: draft.route_type || 'Port to Port',
        mode: (draft.mode || 'FCL') as 'FCL' | 'LCL',
        unit: (draft.unit || 'Container') as 'Container' | 'RT',
        origin_country: String(draft.origin_country || ''),
        pol: String(draft.pol || ''),
        region: draft.region || null,
        dest_country: String(draft.dest_country || ''),
        pod: String(draft.pod || ''),
        container: String(draft.container || ''),
        rate: Number(draft.rate),
        currency: draft.currency || 'USD',
        transit_time: draft.transit_time || null,
        valid_from: String(draft.valid_from || todayIso()),
        valid_to: String(draft.valid_to || ''),
        free_time: draft.free_time != null ? String(draft.free_time) : null,
        carrier: draft.carrier || null,
        etd: draft.etd || null,
        via: draft.via || null,
        remarks: draft.remarks || null,
        received_at: draft.received_at || todayIso(),
      };
      if (!payload.agent_name || !payload.pol || !payload.pod || !payload.container || !payload.valid_to || Number.isNaN(payload.rate)) {
        throw new Error('Fill all required fields');
      }
      if (payload.valid_to < payload.valid_from) throw new Error('Validity To must be after Validity From');
      if (draft.id) return updateOceanRate(draft.id, payload);
      return createOceanRate(payload);
    },
    onSuccess: () => {
      toast.success('Rate saved');
      setDraft(null);
      setOceanTab('register');
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveAirMut = useMutation({
    mutationFn: async () => {
      if (!airDraft) throw new Error('No draft');
      const payload = {
        agent_name: String(airDraft.agent_name || ''),
        origin_country: String(airDraft.origin_country || ''),
        origin_airport: String(airDraft.origin_airport || '').toUpperCase(),
        dest_country: String(airDraft.dest_country || ''),
        dest_airport: String(airDraft.dest_airport || '').toUpperCase(),
        airline: airDraft.airline || null,
        min_charge: airDraft.min_charge == null || airDraft.min_charge === ('' as unknown as number) ? null : Number(airDraft.min_charge),
        breaks: airDraft.breaks || {},
        fsc: airDraft.fsc == null || airDraft.fsc === ('' as unknown as number) ? null : Number(airDraft.fsc),
        ssc: 0,
        currency: airDraft.currency || 'USD',
        transit_time: airDraft.transit_time || null,
        frequency: airDraft.frequency || null,
        via: airDraft.via || null,
        valid_from: String(airDraft.valid_from || todayIso()),
        valid_to: String(airDraft.valid_to || ''),
        remarks: airDraft.remarks || null,
        received_at: todayIso(),
      };
      if (!payload.agent_name || !payload.origin_airport || !payload.dest_airport || !payload.valid_to) {
        throw new Error('Fill agent, airports, countries and validity');
      }
      if (!Object.values(payload.breaks).some((v) => v != null)) throw new Error('Enter at least one weight-break rate');
      if (airDraft.id) return updateAirRate(airDraft.id, payload);
      return createAirRate(payload);
    },
    onSuccess: () => {
      toast.success(airDraft?.id ? 'Air rate updated' : 'Air rate saved');
      setAirDraft(null);
      setAirTab('areg');
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addAgentMut = useMutation({
    mutationFn: () => createFreightAgent(newAgent),
    onSuccess: () => {
      toast.success('Agent added');
      setNewAgent({ name: '', country: '', contact_person: '', email: '', phone: '' });
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveOceanBulkMut = useMutation({
    mutationFn: async () => {
      if (!oceanBulk) throw new Error('No extracted rates');
      const name = oceanBulk.nag.trim() || oceanBulk.agent_name;
      if (!name) throw new Error('Choose an agent or type a new agent name');
      if (!oceanBulk.valid_to) throw new Error('Set validity to');
      const rates = oceanRowsToPayload(oceanBulk.rows, {
        agent_name: name,
        origin_country: oceanBulk.origin_country,
        dest_country: oceanBulk.dest_country,
        valid_from: oceanBulk.valid_from,
        valid_to: oceanBulk.valid_to,
        remarks: oceanBulk.remarks,
        pols: oceanBulk.pols,
        split: oceanBulk.split,
      });
      if (!rates.length) throw new Error('Each rate needs POL, POD, container and amount');
      return importOceanRates({
        rates,
        agent: {
          name,
          country: oceanBulk.agent_country || oceanBulk.origin_country,
          contact_person: oceanBulk.agent_contact,
          email: oceanBulk.agent_email,
          phone: oceanBulk.agent_phone,
        },
      });
    },
    onSuccess: (res: { count?: number }) => {
      toast.success(`Saved ${res.count || 0} ocean rates`);
      setOceanBulk(null);
      setEmailTxt('');
      setOceanTab('register');
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveAirBulkMut = useMutation({
    mutationFn: async () => {
      if (!airBulk) throw new Error('No extracted air rates');
      const name = airBulk.nag.trim() || airBulk.agent_name;
      if (!name) throw new Error('Choose an agent or type a new agent name');
      if (!airBulk.valid_to) throw new Error('Set validity to');
      const rates = airRowsToPayload(airBulk.rows, {
        agent_name: name,
        valid_from: airBulk.valid_from,
        valid_to: airBulk.valid_to,
      }).filter((r) => Object.values(r.breaks || {}).some((v) => v != null));
      if (!rates.length) throw new Error('Each air rate needs airports and at least one weight-break rate');
      return importAirRates({
        rates,
        agent: {
          name,
          country: airBulk.agent_country,
          contact_person: airBulk.agent_contact,
          email: airBulk.agent_email,
          phone: airBulk.agent_phone,
        },
      });
    },
    onSuccess: (res: { count?: number }) => {
      toast.success(`Saved ${res.count || 0} air rates`);
      setAirBulk(null);
      setAirTxt('');
      setAirTab('areg');
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const importCsvMut = useMutation({
    mutationFn: async (txt: string) => {
      let rows = parseCsv(txt);
      if (rows.length && /agent/i.test(rows[0][0] || '')) rows = rows.slice(1);
      const rates = rows
        .filter((c) => c.length >= 10 && c[0]?.trim() && !Number.isNaN(Number(c[6])))
        .map((c) => ({
          agent_name: c[0].trim(),
          origin_country: c[1] || '',
          pol: c[2] || '',
          dest_country: c[3] || '',
          pod: c[4] || '',
          container: c[5] || '',
          rate: Number(c[6]),
          currency: c[7] || 'USD',
          valid_from: c[8],
          valid_to: c[9],
          transit_time: c[10] || null,
          free_time: c[11] || null,
          remarks: c[12] || null,
          mode: 'FCL' as const,
          unit: 'Container' as const,
          route_type: 'Port to Port',
          received_at: todayIso(),
        }));
      if (!rates.length) throw new Error('No valid rows found');
      return importOceanRates({ rates });
    },
    onSuccess: (res: { count?: number }) => {
      toast.success(`Imported ${res.count || 0} rates`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pasteImportMut = useMutation({
    mutationFn: async () => {
      const name = impNag.trim() || impAg;
      if (!name) throw new Error('Choose an agent or type a new agent name');
      const lines = impTxt.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) throw new Error('Paste a header row and at least one data row');
      const grid = lines.map((l) => (l.includes('\t') ? l.split('\t') : l.includes(',') ? (parseCsv(l)[0] || []) : l.trim().split(/\s{2,}/)));
      const header = grid[0].map((h) => h.toLowerCase());
      const idx = (re: RegExp) => header.findIndex((h) => re.test(h));
      const iPod = idx(/dest|pod|discharge/);
      const iPol = idx(/pol|origin|loading/);
      const iCt = idx(/vol|cbm|container|size/);
      const iRate = idx(/rate|price|freight|usd|amount/);
      const iDc = idx(/country/);
      const iTt = idx(/t\/t|transit|days/);
      const iCar = idx(/carrier|line/);
      const iVia = idx(/via|rout/);
      const iRem = idx(/remark|note/);
      const rates = grid.slice(1).flatMap((c) => {
        const rateRaw = iRate >= 0 ? String(c[iRate] || '').replace(/[^\d.\-]/g, '') : '';
        const f = parseFloat(rateRaw);
        const pod = iPod >= 0 ? (c[iPod] || '').trim() : '';
        if (!pod || Number.isNaN(f)) return [];
        return [
          {
            agent_name: name,
            origin_country: impOc,
            pol: iPol >= 0 ? (c[iPol] || '').trim() : '',
            dest_country: iDc >= 0 ? (c[iDc] || '').trim() : '',
            pod,
            container: iCt >= 0 ? (c[iCt] || '').trim() : '',
            rate: f,
            currency: 'USD',
            valid_from: impFrom,
            valid_to: impTo,
            transit_time: iTt >= 0 ? ((/^\d+$/.test(c[iTt] || '') ? `${c[iTt]} days` : c[iTt]) || null) : null,
            carrier: iCar >= 0 ? (c[iCar] || '').trim() : null,
            via: iVia >= 0 ? (c[iVia] || '').trim() : null,
            remarks: iRem >= 0 ? (c[iRem] || '').trim() : null,
            mode: impMode,
            unit: (impMode === 'LCL' ? 'RT' : 'Container') as 'RT' | 'Container',
            route_type: 'Port to Port',
            received_at: todayIso(),
          },
        ];
      });
      if (!rates.length) throw new Error('No valid rows found. Check columns.');
      return importOceanRates({ rates, agent: { name, country: impOc } });
    },
    onSuccess: (res: { count?: number }) => {
      toast.success(`Imported ${res.count || 0} rates`);
      setImpTxt('');
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const oceanLanes = useMemo(
    () => buildOceanLanes(ocean, lm, { q, ag: fAg, oc: fOc, cr: fCr, exp: showExp }),
    [ocean, lm, q, fAg, fOc, fCr, showExp],
  );

  const airLanes = useMemo(() => buildAirLanes(air, { q: aq, ag: aAg, al: aAl, exp: aExp }), [air, aq, aAg, aAl, aExp]);

  const oceanStats = useMemo(() => {
    const statuses = ocean.map((x) => rateStatus(x.valid_from, x.valid_to));
    const lanes = new Set(ocean.map((x) => `${x.pol}|${x.pod}`)).size;
    return [
      ['Total rates', ocean.length, 'all records'] as const,
      ['Active rates', statuses.filter((s) => s !== 'Expired').length, 'valid today', 'ok'] as const,
      ['Expiring soon', statuses.filter((s) => s === 'Expiring').length, 'in next 7 days', 'warn'] as const,
      ['Expired rates', statuses.filter((s) => s === 'Expired').length, 'past validity', 'bad'] as const,
      ['Agents', agents.length, 'active'] as const,
      ['Trade lanes', lanes, 'unique POL – POD'] as const,
    ];
  }, [ocean, agents]);

  const airStats = useMemo(() => {
    const statuses = air.map((x) => rateStatus(x.valid_from, x.valid_to));
    const lanes = new Set(air.map((x) => `${x.origin_airport}|${x.dest_airport}`)).size;
    const ags = new Set(air.map((x) => x.agent_name)).size;
    return [
      ['Total air rates', air.length, 'all records'] as const,
      ['Active rates', statuses.filter((s) => s !== 'Expired').length, 'valid today', 'ok'] as const,
      ['Expiring soon', statuses.filter((s) => s === 'Expiring').length, 'in next 7 days', 'warn'] as const,
      ['Expired rates', statuses.filter((s) => s === 'Expired').length, 'past validity', 'bad'] as const,
      ['Agents', ags, 'with air rates'] as const,
      ['Air lanes', lanes, 'unique airport pairs'] as const,
    ];
  }, [air]);

  if (isLoading) {
    return (
      <div className="frates page-shell">
        <div className="card empty">Loading freight rates…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="frates page-shell">
        <div className="card empty err">
          Could not load freight rates. Run migration <code>062_freight_rates.sql</code> if tables are missing.
        </div>
      </div>
    );
  }

  const openOcean = () => {
    setMod('ocean');
    setOceanTab('dashboard');
  };
  const openAir = () => {
    setMod('air');
    setAirTab('adash');
  };

  const blankOcean = (): Partial<OceanFreightRate> => ({
    mode: 'FCL',
    unit: 'Container',
    route_type: 'Port to Port',
    container: '40HQ',
    currency: 'USD',
    free_time: '14',
    valid_from: todayIso(),
    received_at: todayIso(),
  });

  const blankAir = (): Partial<AirFreightRate> => ({
    currency: 'USD',
    breaks: {},
    valid_from: todayIso(),
    received_at: todayIso(),
  });

  const showOceanResult = (result: OceanExtractResult) => {
    if (!result.found) {
      toast.error('No freight rates were found in that text or screenshot.');
      return;
    }
    setMod('ocean');
    if (result.rows.length === 1 && result.rows[0]?.pol && result.rows[0]?.pod) {
      const row = result.rows[0];
      setDraft({
        ...blankOcean(),
        pol: row.pol || '',
        pod: row.pod || '',
        origin_country: row.origin_country || result.origin_country || '',
        dest_country: row.dest_country || result.dest_country || '',
        container: row.container || '40HQ',
        rate: row.rate,
        carrier: row.carrier || '',
        valid_from: row.valid_from || result.valid_from,
        valid_to: row.valid_to || result.valid_to,
        remarks: row.remarks || result.remarks || '',
        currency: row.currency || 'USD',
        agent_name: result.agent_name || '',
        mode: row.mode,
        unit: row.unit,
        transit_time: row.transit_time || '',
        free_time: row.free_time || '',
        etd: row.etd || '',
        via: row.via || '',
        region: row.region || '',
      });
      setOceanTab('form');
      toast.success('Form pre-filled from the rate details');
      return;
    }
    setOceanBulk({ ...result, nag: result.agent_name });
    setOceanTab('bulk');
    toast.success(`Found ${result.rows.length} rate line${result.rows.length === 1 ? '' : 's'}. Review and save.`);
  };

  const showAirResult = (result: AirExtractResult) => {
    if (!result.found) {
      toast.error('No freight rates were found in that text or screenshot.');
      return;
    }
    setMod('air');
    setAirBulk({ ...result, nag: result.agent_name });
    setAirTab('abulk');
    toast.success(`Found ${result.rows.length} air rate${result.rows.length === 1 ? '' : 's'}. Review and save.`);
  };

  const applyOceanExtract = async (input: { text: string; images: File[] }) => {
    const extracted = await extractFreightWithLlm('ocean', input.text, input.images);
    if (extracted.kind === 'air') {
      showAirResult(extracted.result as AirExtractResult);
      return;
    }
    showOceanResult(extracted.result as OceanExtractResult);
  };

  const applyAirExtract = async (input: { text: string; images: File[] }) => {
    const extracted = await extractFreightWithLlm('air', input.text, input.images);
    if (extracted.kind === 'ocean') {
      showOceanResult(extracted.result as OceanExtractResult);
      return;
    }
    showAirResult(extracted.result as AirExtractResult);
  };

  const oceanIntake = (active: boolean) => (
    <FreightRateIntake
      kind="ocean"
      text={emailTxt}
      onText={setEmailTxt}
      busy={extractBusy}
      status={extractStatus}
      active={active}
      onExtract={async (input) => {
        setExtractBusy(true);
        setExtractStatus('Extracting ocean rates…');
        try {
          await applyOceanExtract(input);
        } catch (e) {
          toast.error(e instanceof Error ? e.message : 'Could not read those rates.');
        } finally {
          setExtractBusy(false);
          setExtractStatus('');
        }
      }}
      onClear={() => {
        setEmailTxt('');
        setExtractStatus('');
      }}
    />
  );

  const airIntake = (active: boolean) => (
    <FreightRateIntake
      kind="air"
      text={airTxt}
      onText={setAirTxt}
      busy={extractBusy}
      status={extractStatus}
      active={active}
      onExtract={async (input) => {
        setExtractBusy(true);
        setExtractStatus('Extracting air rates…');
        try {
          await applyAirExtract(input);
        } catch (e) {
          toast.error(e instanceof Error ? e.message : 'Could not read those rates.');
        } finally {
          setExtractBusy(false);
          setExtractStatus('');
        }
      }}
      onClear={() => {
        setAirTxt('');
        setExtractStatus('');
      }}
    />
  );

  const renderHome = () => {
    const oa = ocean.filter((x) => rateStatus(x.valid_from, x.valid_to) !== 'Expired').length;
    const oe = ocean.filter((x) => rateStatus(x.valid_from, x.valid_to) === 'Expiring').length;
    const ol = new Set(ocean.map((x) => `${x.pol}|${x.pod}`)).size;
    const aa = air.filter((x) => rateStatus(x.valid_from, x.valid_to) !== 'Expired').length;
    const ae = air.filter((x) => rateStatus(x.valid_from, x.valid_to) === 'Expiring').length;
    const al = new Set(air.map((x) => `${x.origin_airport}|${x.dest_airport}`)).size;
    return (
      <>
        <h2 style={{ marginBottom: 4 }}>Choose a module</h2>
        <p className="mut" style={{ marginTop: 0 }}>
          Pick the type of freight rates you want to work with.
        </p>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16 }}>
          <div className="card mod-tile" onClick={openOcean} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openOcean()}>
            <div style={{ fontSize: 40 }}>🚢</div>
            <h2 style={{ margin: '8px 0 4px', fontSize: 22 }}>Ocean Freight</h2>
            <p className="mut" style={{ margin: '0 0 16px' }}>
              FCL and LCL rates by port and container, with agent comparison.
            </p>
            <div className="row" style={{ gap: 24 }}>
              <div>
                <b style={{ fontSize: 24 }}>{oa}</b>
                <br />
                <span className="mut">active rates</span>
              </div>
              <div>
                <b style={{ fontSize: 24 }}>{ol}</b>
                <br />
                <span className="mut">lanes</span>
              </div>
              <div>
                <b style={{ fontSize: 24, color: oe ? 'var(--fr-warn)' : 'inherit' }}>{oe}</b>
                <br />
                <span className="mut">expiring soon</span>
              </div>
            </div>
            <p style={{ margin: '18px 0 0' }}>
              <span className="btn">Open Ocean Freight →</span>
            </p>
          </div>
          <div className="card mod-tile air" onClick={openAir} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openAir()}>
            <div style={{ fontSize: 40 }}>✈️</div>
            <h2 style={{ margin: '8px 0 4px', fontSize: 22 }}>Air Freight</h2>
            <p className="mut" style={{ margin: '0 0 16px' }}>
              Per-kg rates by airport and weight break, with agent comparison.
            </p>
            <div className="row" style={{ gap: 24 }}>
              <div>
                <b style={{ fontSize: 24 }}>{aa}</b>
                <br />
                <span className="mut">active rates</span>
              </div>
              <div>
                <b style={{ fontSize: 24 }}>{al}</b>
                <br />
                <span className="mut">lanes</span>
              </div>
              <div>
                <b style={{ fontSize: 24, color: ae ? 'var(--fr-warn)' : 'inherit' }}>{ae}</b>
                <br />
                <span className="mut">expiring soon</span>
              </div>
            </div>
            <p style={{ margin: '18px 0 0' }}>
              <span className="btn">Open Air Freight →</span>
            </p>
          </div>
        </div>
      </>
    );
  };

  const renderBestOcean = () => {
    const { cols, lanes } = buildOceanLanes(ocean, 'FCL');
    const needle = bestOceanQ.trim().toLowerCase();
    const matched = needle
      ? lanes.filter((lane) => `${lane.pol} ${lane.pod} ${lane.oc} ${lane.dc}`.toLowerCase().includes(needle))
      : lanes;
    const top = needle ? matched : matched.slice(0, 8);
    const exp = ocean.filter((x) => rateStatus(x.valid_from, x.valid_to) === 'Expiring');
    return (
      <>
        {exp.length ? (
          <div className="card" style={{ borderColor: 'var(--fr-warn)' }}>
            <b>
              ⚠️ {exp.length} rate{exp.length > 1 ? 's' : ''} expiring within 7 days
            </b>
            <div className="row" style={{ marginTop: 8 }}>
              {exp.slice(0, 6).map((x) => (
                <span key={x.id} className="pill Expiring">
                  {x.agent_name} · {x.pol}→{x.pod} {x.container} · {fmtDate(x.valid_to)}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        <div className="card best">
          <h2>
            🏆 Best rates now{' '}
            <span className="mut" style={{ fontSize: 12, fontWeight: 400 }}>
              lowest active FCL rate per lane
            </span>
          </h2>
          <input
            value={bestOceanQ}
            onChange={(e) => setBestOceanQ(e.target.value)}
            placeholder="Search a place, POL or POD"
            aria-label="Search best ocean rates by place"
            style={{ marginBottom: 10 }}
          />
          {top.length ? (
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>Lane</th>
                    {cols.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {top.map((x) => (
                    <tr key={x.key}>
                      <td>
                        <b>
                          {x.pol} → {x.pod}
                        </b>
                        <br />
                        <span className="mut">
                          {x.rows.length} agent{x.rows.length > 1 ? 's' : ''}
                        </span>
                      </td>
                      {cols.map((c) => {
                        const b = x.best[c];
                        return (
                          <td key={c} title={b ? b.agent : undefined}>
                            {b ? <span className="chip">{money(b.f)}</span> : <span className="mut">–</span>}
                          </td>
                        );
                      })}
                      <td>
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => {
                            setLaneKey(x.key);
                            setRv('lane');
                            setLm('FCL');
                            setOceanTab('register');
                          }}
                        >
                          Compare
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">{needle ? 'No active rates for that place.' : 'No active FCL rates yet.'}</div>
          )}
        </div>
      </>
    );
  };

  const renderOceanRegister = () => {
    const list = ocean.filter(
      (x) =>
        matchText([x.origin_country, x.pol, x.dest_country, x.pod, x.agent_name, x.container, x.remarks || ''], q) &&
        (!fCt || x.container === fCt) &&
        (!fAg || x.agent_name === fAg) &&
        (!fSt || rateStatus(x.valid_from, x.valid_to) === fSt),
    );
    const lanes = laneKey ? oceanLanes.lanes.filter((l) => l.key === laneKey) : oceanLanes.lanes;
    const cts = [...new Set(ocean.map((x) => x.container))];
    const ags = [...new Set(ocean.map((x) => x.agent_name))];
    const ocs = [...new Set(ocean.map((x) => x.origin_country).filter(Boolean))];
    const crs = [...new Set(ocean.map((x) => x.carrier).filter(Boolean) as string[])];

    return (
      <>
        <div className="row" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Rate register</h2>
          <span style={{ marginLeft: 'auto' }}>
            <button type="button" className={`btn ${rv === 'lane' ? '' : 'sec'} sm`} onClick={() => setRv('lane')}>
              By lane
            </button>{' '}
            <button type="button" className={`btn ${rv === 'table' ? '' : 'sec'} sm`} onClick={() => setRv('table')}>
              Table
            </button>
          </span>
        </div>
        {rv === 'lane' ? (
          <>
            <div className="card">
              <div className="bar">
                <input className="wide" placeholder="Search origin, POL, destination, POD, agent…" value={q} onChange={(e) => setQ(e.target.value)} />
                <select value={fOc} onChange={(e) => setFOc(e.target.value)}>
                  <option value="">All origins</option>
                  {ocs.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <select value={fAg} onChange={(e) => setFAg(e.target.value)}>
                  <option value="">All agents</option>
                  {ags.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <select value={fCr} onChange={(e) => setFCr(e.target.value)}>
                  <option value="">All carriers</option>
                  {crs.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
              <div className="row">
                <span>
                  <button type="button" className={`btn ${lm === 'FCL' ? '' : 'sec'} sm`} onClick={() => { setLm('FCL'); setLaneKey(''); }}>
                    FCL
                  </button>{' '}
                  <button type="button" className={`btn ${lm === 'LCL' ? '' : 'sec'} sm`} onClick={() => { setLm('LCL'); setLaneKey(''); }}>
                    LCL
                  </button>
                </span>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', margin: 0, fontSize: 13, color: 'var(--fr-ink)' }}>
                  <input type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={showExp} onChange={(e) => setShowExp(e.target.checked)} />
                  Show expired
                </label>
                {laneKey ? (
                  <button type="button" className="btn sec sm" onClick={() => setLaneKey('')}>
                    ✕ Showing one lane — show all
                  </button>
                ) : null}
                <span className="mut">
                  {lanes.length} lane{lanes.length === 1 ? '' : 's'}
                  {lm === 'LCL' ? ' · rates in USD/RT' : ''}
                </span>
              </div>
            </div>
            {lanes.length ? (
              lanes.map((l) => (
                <div className="card" key={l.key}>
                  <h3 style={{ margin: 0 }}>
                    {l.pol} → {l.pod}
                  </h3>
                  <span className="mut">
                    {l.oc} → {l.dc} · {l.rows.length} agent{l.rows.length > 1 ? 's' : ''}
                  </span>
                  <p className="mut" style={{ margin: '6px 0 0' }}>
                    Click a rate to update it. Use Rates to open every line for this agent.
                  </p>
                  <div className="tw" style={{ marginTop: 8 }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Agent</th>
                          {oceanLanes.cols.map((c) => (
                            <th key={c}>{c}</th>
                          ))}
                          <th>Carrier</th>
                          <th>Valid to</th>
                          <th>Status</th>
                          <th>Rates</th>
                        </tr>
                      </thead>
                      <tbody>
                        {l.rows.map((r) => {
                          const agentRates = ocean.filter(
                            (x) =>
                              x.pol === l.pol &&
                              x.pod === l.pod &&
                              x.agent_name === r.n &&
                              (x.mode || 'FCL') === lm &&
                              (showExp || rateStatus(x.valid_from, x.valid_to) !== 'Expired'),
                          );
                          return (
                            <tr key={r.n}>
                              <td>
                                <Avatar name={r.n} />
                                {r.n}
                              </td>
                              {oceanLanes.cols.map((c) => {
                                const v = r.cells[c];
                                const b = l.best[c];
                                const hit = v != null && b && v === b.f;
                                const rateId = r.ids[c];
                                const rate = rateId ? ocean.find((x) => x.id === rateId) : null;
                                return (
                                  <td key={c} style={hit ? { background: 'var(--fr-hi)' } : undefined}>
                                    {v == null || !rate ? (
                                      <span className="mut">–</span>
                                    ) : (
                                      <button
                                        type="button"
                                        className="rate-cell"
                                        title={`Update ${c} for ${r.n}`}
                                        onClick={() => {
                                          setDraft({
                                            ...rate,
                                            valid_from: dateOnly(rate.valid_from),
                                            valid_to: dateOnly(rate.valid_to),
                                          });
                                          setOceanTab('form');
                                        }}
                                      >
                                        {money(v)}
                                      </button>
                                    )}
                                  </td>
                                );
                              })}
                              <td>{r.car.join(' / ') || '–'}</td>
                              <td>{fmtDate(r.to)}</td>
                              <td>
                                <span className={`pill ${r.stt}`}>{r.stt}</span>
                              </td>
                              <td>
                                <div className="lane-actions">
                                  <button
                                    type="button"
                                    className="btn sec sm"
                                    onClick={() => {
                                      setQ(`${l.pol} ${l.pod}`);
                                      setFAg(r.n);
                                      setFCt('');
                                      setFSt('');
                                      setRv('table');
                                    }}
                                  >
                                    {`${agentRates.length} rate${agentRates.length === 1 ? '' : 's'}`}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="lowest-row">
                          <td>Lowest</td>
                          {oceanLanes.cols.map((c) => {
                            const b = l.best[c];
                            return (
                              <td key={c} title={b ? b.agent : undefined}>
                                {b ? <b>{money(b.f)}</b> : <span className="mut">–</span>}
                              </td>
                            );
                          })}
                          <td colSpan={4}>
                            <span className="mut">
                              {[
                                ...new Set(
                                  oceanLanes.cols
                                    .map((c) => l.best[c]?.agent)
                                    .filter((name): name is string => Boolean(name)),
                                ),
                              ].join(' · ') || '–'}
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            ) : (
              <div className="card empty">No {lm} lanes match. Try “Show expired” or clear the filters.</div>
            )}
          </>
        ) : (
          <div className="card">
            <div className="bar">
              <input className="wide" placeholder="Search by origin, destination, POL, POD, agent or container" value={q} onChange={(e) => setQ(e.target.value)} />
              <select value={fCt} onChange={(e) => setFCt(e.target.value)}>
                <option value="">All containers</option>
                {cts.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select value={fAg} onChange={(e) => setFAg(e.target.value)}>
                <option value="">All agents</option>
                {ags.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select value={fSt} onChange={(e) => setFSt(e.target.value)}>
                <option value="">All status</option>
                {['Active', 'Expiring', 'Expired'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Route</th>
                    <th>Agent</th>
                    <th>Container</th>
                    <th>Rate</th>
                    <th>Currency</th>
                    <th>Carrier / ETD</th>
                    <th>Transit</th>
                    <th>Via</th>
                    <th>Validity</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.map((x) => {
                    const s = rateStatus(x.valid_from, x.valid_to);
                    return (
                      <tr key={x.id}>
                        <td>{fmtDate(x.received_at)}</td>
                        <td>
                          <b>
                            {x.origin_country} → {x.dest_country}
                          </b>
                          <br />
                          <span className="mut">
                            {x.pol} → {x.pod}
                          </span>
                        </td>
                        <td>
                          <Avatar name={x.agent_name} />
                          {x.agent_name}
                        </td>
                        <td>{x.container}</td>
                        <td>
                          <b>{money(x.rate)}</b>
                        </td>
                        <td>
                          {x.currency}
                          {x.unit === 'RT' ? '/RT' : ''}
                        </td>
                        <td>
                          {x.carrier || ''}
                          {x.etd ? (
                            <>
                              <br />
                              <span className="mut">{x.etd}</span>
                            </>
                          ) : null}
                        </td>
                        <td>{x.transit_time}</td>
                        <td>{x.via}</td>
                        <td>
                          {fmtDate(x.valid_from)} – {fmtDate(x.valid_to)}
                        </td>
                        <td>
                          <span className={`pill ${s}`}>{s}</span>
                        </td>
                        <td>
                          <div className="lane-actions">
                            <button
                              type="button"
                              className="btn sec sm"
                              onClick={() => {
                                setDraft({
                                  ...x,
                                  valid_from: dateOnly(x.valid_from),
                                  valid_to: dateOnly(x.valid_to),
                                });
                                setOceanTab('form');
                              }}
                            >
                              Update
                            </button>
                            <button
                              type="button"
                              className="btn sec sm"
                              onClick={async () => {
                                if (!confirm('Delete this rate?')) return;
                                try {
                                  await deleteOceanRate(x.id);
                                  toast.success('Deleted');
                                  invalidate();
                                } catch (e) {
                                  toast.error((e as Error).message);
                                }
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mut">
              Showing {list.length} of {ocean.length} rates
            </p>
          </div>
        )}
      </>
    );
  };

  const renderCompare = () => {
    const pols = [...new Set(ocean.map((x) => `${x.pol}|${x.origin_country}`))];
    const pods = [...new Set(ocean.map((x) => `${x.pod}|${x.dest_country}`))];
    const cts = [...new Set(ocean.map((x) => ctKey(x.container)).filter(Boolean))];
    const cur = {
      pol: cmp.pol || pols[0] || '',
      pod: cmp.pod || pods[0] || '',
      ct: cmp.ct || cts[0] || '',
    };
    const [pl] = cur.pol.split('|');
    const [pd] = cur.pod.split('|');
    const list = ocean
      .filter(
        (x) =>
          x.pol === pl &&
          x.pod === pd &&
          ctKey(x.container) === ctKey(cur.ct) &&
          rateStatus(x.valid_from, x.valid_to) !== 'Expired',
      )
      .sort((a, b) => Number(a.rate) - Number(b.rate));

    return (
      <>
        <div className="card">
          <h2>Route comparison</h2>
          <div className="grid">
            <div>
              <label>Origin / POL</label>
              <select value={cur.pol} onChange={(e) => setCmp({ ...cur, pol: e.target.value })}>
                {pols.map((x) => (
                  <option key={x} value={x}>
                    {x.split('|')[0]} ({x.split('|')[1]})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Destination / POD</label>
              <select value={cur.pod} onChange={(e) => setCmp({ ...cur, pod: e.target.value })}>
                {pods.map((x) => (
                  <option key={x} value={x}>
                    {x.split('|')[0]} ({x.split('|')[1]})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Container</label>
              <select value={cur.ct} onChange={(e) => setCmp({ ...cur, ct: e.target.value })}>
                {cts.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <div className="card">
          {list.length ? (
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Agent</th>
                    <th>Ocean freight</th>
                    <th>Currency</th>
                    <th>Transit</th>
                    <th>Validity</th>
                    <th>Free time</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((x, i) => (
                    <tr key={x.id} className={i ? '' : 'top'}>
                      <td>{i + 1}</td>
                      <td>
                        <Avatar name={x.agent_name} />
                        {x.agent_name}
                      </td>
                      <td>
                        <b>{money(x.rate)}</b>
                      </td>
                      <td>{x.currency}</td>
                      <td>{x.transit_time}</td>
                      <td>
                        {fmtDate(x.valid_from)} – {fmtDate(x.valid_to)}
                      </td>
                      <td>{x.free_time} days</td>
                      <td>{x.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">No valid rates for this lane and container.</div>
          )}
        </div>
      </>
    );
  };

  const renderAgents = () => (
    <>
      <div className="card">
        <h2>Agents</h2>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Agent name</th>
                <th>Country</th>
                <th>Contact</th>
                <th>Email</th>
                <th>Phone</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {agents.map((a: FreightAgent) => (
                <tr key={a.id}>
                  <td>
                    <Avatar name={a.name} />
                    <b>{a.name}</b>
                  </td>
                  <td>{a.country}</td>
                  <td>{a.contact_person}</td>
                  <td>{a.email}</td>
                  <td>{a.phone}</td>
                  <td>
                    <button
                      type="button"
                      className="btn sec sm"
                      onClick={() => setEditingAgent({ ...a })}
                    >
                      Update
                    </button>{' '}
                    <button
                      type="button"
                      className="btn sec sm"
                      onClick={async () => {
                        if (!confirm(`Delete agent ${a.name}?`)) return;
                        try {
                          await deleteFreightAgent(a.id);
                          toast.success('Agent deleted');
                          invalidate();
                        } catch (e) {
                          toast.error((e as Error).message);
                        }
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {editingAgent ? (
        <div className="card">
          <h3>Update agent</h3>
          <div className="grid">
            {(
              [
                ['name', 'Agent name'],
                ['country', 'Country'],
                ['contact_person', 'Contact person'],
                ['email', 'Email'],
                ['phone', 'Phone'],
              ] as const
            ).map(([k, label]) => (
              <div key={k}>
                <label>{label}</label>
                <input
                  value={editingAgent[k] || ''}
                  onChange={(e) => setEditingAgent({ ...editingAgent, [k]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <p className="row" style={{ marginTop: 12 }}>
            <button type="button" className="btn sec" onClick={() => setEditingAgent(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                if (!editingAgent.name.trim()) {
                  toast.error('Agent name is required');
                  return;
                }
                try {
                  await updateFreightAgent(editingAgent.id, {
                    name: editingAgent.name,
                    country: editingAgent.country,
                    contact_person: editingAgent.contact_person,
                    email: editingAgent.email,
                    phone: editingAgent.phone,
                  });
                  toast.success('Agent updated');
                  setEditingAgent(null);
                  invalidate();
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              Save update
            </button>
          </p>
        </div>
      ) : null}
      <div className="card">
        <h3>Add agent</h3>
        <div className="grid">
          {(
            [
              ['name', 'Agent name'],
              ['country', 'Country'],
              ['contact_person', 'Contact person'],
              ['email', 'Email'],
              ['phone', 'Phone'],
            ] as const
          ).map(([k, label]) => (
            <div key={k}>
              <label>{label}</label>
              <input
                value={newAgent[k]}
                onChange={(e) => setNewAgent({ ...newAgent, [k]: e.target.value })}
              />
            </div>
          ))}
        </div>
        <p style={{ margin: '12px 0 0' }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (!newAgent.name.trim() || !newAgent.country.trim()) {
                toast.error('Name and country are required');
                return;
              }
              addAgentMut.mutate();
            }}
          >
            + Add agent
          </button>
        </p>
      </div>
    </>
  );

  const renderImports = () => (
    <>
      <div className="card">
        <h2>Paste agent rate table</h2>
        <p className="mut">Copy a table from email or Excel and paste it here. Columns are detected from headings.</p>
        <div className="grid">
          <div>
            <label>Agent</label>
            <select value={impAg} onChange={(e) => setImpAg(e.target.value)}>
              <option value="">Select agent</option>
              {agents.map((a) => (
                <option key={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label>…or new agent name</label>
            <input value={impNag} onChange={(e) => setImpNag(e.target.value)} />
          </div>
          <div>
            <label>Origin country</label>
            <input value={impOc} onChange={(e) => setImpOc(e.target.value)} />
          </div>
          <div>
            <label>Mode</label>
            <select value={impMode} onChange={(e) => setImpMode(e.target.value as 'FCL' | 'LCL')}>
              <option>LCL</option>
              <option>FCL</option>
            </select>
          </div>
          <div>
            <label>Validity from</label>
            <input type="date" value={impFrom} onChange={(e) => setImpFrom(e.target.value)} />
          </div>
          <div>
            <label>Validity to</label>
            <input type="date" value={impTo} onChange={(e) => setImpTo(e.target.value)} />
          </div>
        </div>
        <label style={{ marginTop: 12 }}>Paste table</label>
        <textarea value={impTxt} onChange={(e) => setImpTxt(e.target.value)} placeholder="Paste tab or comma separated rows…" />
        <p>
          <button type="button" className="btn" onClick={() => pasteImportMut.mutate()} disabled={pasteImportMut.isPending}>
            Detect & import
          </button>
        </p>
      </div>
      <div className="split">
        <div className="card">
          <h2>Import rates (CSV file)</h2>
          <p className="mut">Bulk upload rates from a CSV file.</p>
          <div className="drop">
            <div style={{ fontSize: 32 }}>☁️</div>
            <p>
              <label style={{ display: 'inline', color: 'var(--fr-pri)', cursor: 'pointer', fontSize: 14 }}>
                Click to browse
                <input
                  type="file"
                  accept=".csv,text/csv"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const txt = await f.text();
                    importCsvMut.mutate(txt);
                    e.target.value = '';
                  }}
                />
              </label>
            </p>
            <p className="mut">Supported format: CSV (.csv)</p>
          </div>
        </div>
        <div className="card">
          <h3>Import guidelines</h3>
          <ul style={{ paddingLeft: 18 }}>
            <li>Use the standard column order below.</li>
            <li>Required: Agent, Origin Country, POL, Destination Country, POD, Container, Ocean Freight, Currency, Validity From, Validity To.</li>
            <li>Dates as YYYY-MM-DD.</li>
          </ul>
          <p>
            <code style={{ fontSize: 12, wordBreak: 'break-all' }}>{OCEAN_CSV_HEADER}</code>
          </p>
          <button
            type="button"
            className="btn sec"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  `${OCEAN_CSV_HEADER}\nAirfast Freight,China,Shanghai,United Kingdom,Felixstowe,40HQ,2700,USD,2026-12-01,2026-12-15,28-30 days,14,Weekly`,
                );
                toast.success('Template copied');
              } catch {
                toast.error('Copy failed');
              }
            }}
          >
            Copy template header
          </button>
        </div>
      </div>
    </>
  );

  const renderOceanForm = () => {
    const d = draft || blankOcean();
    const set = (k: keyof OceanFreightRate, v: string | number) => setDraft({ ...d, [k]: v });
    return (
      <div className="split">
        <div className="card">
          <h2>{d.id ? 'Edit rate' : 'New rate'}</h2>
          <div className="grid">
            <div>
              <label>Agent *</label>
              <input
                list="fr-agents"
                value={d.agent_name || ''}
                onChange={(e) => set('agent_name', e.target.value)}
                placeholder="Select or type agent name"
              />
              <datalist id="fr-agents">
                {agents.map((a) => (
                  <option key={a.id} value={a.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label>Route type</label>
              <select value={d.route_type || 'Port to Port'} onChange={(e) => set('route_type', e.target.value)}>
                {['Port to Port', 'Door to Port', 'Port to Door'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            {(
              [
                ['origin_country', 'Origin country *'],
                ['pol', 'POL *'],
                ['dest_country', 'Destination country *'],
                ['pod', 'POD *'],
              ] as const
            ).map(([k, label]) => (
              <div key={k}>
                <label>{label}</label>
                <input value={(d[k] as string) || ''} onChange={(e) => set(k, e.target.value)} />
              </div>
            ))}
            <div>
              <label>Mode</label>
              <select value={d.mode || 'FCL'} onChange={(e) => set('mode', e.target.value)}>
                <option>FCL</option>
                <option>LCL</option>
              </select>
            </div>
            <div>
              <label>Container / volume *</label>
              <input list="fr-cts" value={d.container || ''} onChange={(e) => set('container', e.target.value)} />
              <datalist id="fr-cts">
                {['20GP', '40GP', '40HQ', '45HC', '<1 CBM', '1-3 CBM'].map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </div>
            <div>
              <label>Rate *</label>
              <input type="number" value={d.rate ?? ''} onChange={(e) => set('rate', e.target.value === '' ? '' : Number(e.target.value))} />
            </div>
            <div>
              <label>Rate unit</label>
              <select value={d.unit || 'Container'} onChange={(e) => set('unit', e.target.value)}>
                <option>Container</option>
                <option>RT</option>
              </select>
            </div>
            {(
              [
                ['region', 'Region'],
                ['carrier', 'Carrier'],
                ['etd', 'ETD'],
                ['via', 'Via'],
                ['transit_time', 'Transit time'],
                ['free_time', 'Free time (days)'],
                ['remarks', 'Remarks'],
              ] as const
            ).map(([k, label]) => (
              <div key={k}>
                <label>{label}</label>
                <input value={(d[k] as string) || ''} onChange={(e) => set(k, e.target.value)} />
              </div>
            ))}
            <div>
              <label>Currency</label>
              <select value={d.currency || 'USD'} onChange={(e) => set('currency', e.target.value)}>
                {['USD', 'EUR', 'GBP'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Validity from *</label>
              <input type="date" value={d.valid_from || ''} onChange={(e) => set('valid_from', e.target.value)} />
            </div>
            <div>
              <label>Validity to *</label>
              <input type="date" value={d.valid_to || ''} onChange={(e) => set('valid_to', e.target.value)} />
            </div>
          </div>
          <p className="row" style={{ marginTop: 14 }}>
            <button type="button" className="btn sec" onClick={() => { setDraft(null); setOceanTab('dashboard'); }}>
              Cancel
            </button>
            <button type="button" className="btn" onClick={() => saveOceanMut.mutate()} disabled={saveOceanMut.isPending}>
              {d.id ? 'Save update' : 'Save rate'}
            </button>
          </p>
        </div>
        {oceanIntake(true)}
      </div>
    );
  };

  const renderAirBest = () => {
    const needle = bestAirQ.trim().toLowerCase();
    const matched = buildAirLanes(air).filter((lane) =>
      needle ? `${lane.ol} ${lane.dl} ${lane.oc} ${lane.dc}`.toLowerCase().includes(needle) : true,
    );
    const lanes = needle ? matched : matched.slice(0, 8);
    return (
      <div className="card best">
        <h2>
          ✈️ Best air rates now{' '}
          <span className="mut" style={{ fontSize: 12, fontWeight: 400 }}>
            lowest active USD/kg per lane
          </span>
        </h2>
        <input
          value={bestAirQ}
          onChange={(e) => setBestAirQ(e.target.value)}
          placeholder="Search an airport or place"
          aria-label="Search best air rates by place"
          style={{ marginBottom: 10 }}
        />
        {lanes.length ? (
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Lane</th>
                  {WEIGHT_BREAKS.map(([k, t]) => (
                    <th key={k}>{t}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {lanes.map((x) => (
                  <tr key={x.key}>
                    <td>
                      <b>
                        {x.ol} → {x.dl}
                      </b>
                      <br />
                      <span className="mut">
                        {x.rows.length} rate{x.rows.length > 1 ? 's' : ''}
                      </span>
                    </td>
                    {WEIGHT_BREAKS.map(([k]) => {
                      const b = x.best[k];
                      return (
                        <td key={k}>
                          {b ? (
                            <>
                              <span className="chip">{money(b.f)}</span>
                              <br />
                              <span className="mut" style={{ fontSize: 11 }}>
                                {b.agent}
                                {b.al ? ` · ${b.al}` : ''}
                              </span>
                            </>
                          ) : (
                            '–'
                          )}
                        </td>
                      );
                    })}
                    <td>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => {
                          setALane(x.key);
                          setAirTab('areg');
                        }}
                      >
                        Compare
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">{needle ? 'No active air rates for that place.' : 'No active air rates yet.'}</div>
        )}
      </div>
    );
  };

  const renderAirRegister = () => {
    const ls = aLane ? airLanes.filter((l) => l.key === aLane) : airLanes;
    const ags = [...new Set(air.map((x) => x.agent_name))];
    const als = [...new Set(air.map((x) => x.airline).filter(Boolean) as string[])];
    return (
      <>
        <div className="row" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>✈️ Air rate register</h2>
          <button
            type="button"
            className="btn"
            style={{ marginLeft: 'auto' }}
            onClick={() => {
              setAirDraft(blankAir());
              setAirTab('aform');
            }}
          >
            + New air rate
          </button>
        </div>
        <div className="card">
          <div className="bar">
            <input className="wide" placeholder="Search origin, destination, airport, agent, airline…" value={aq} onChange={(e) => setAq(e.target.value)} />
            <select value={aAg} onChange={(e) => setAAg(e.target.value)}>
              <option value="">All agents</option>
              {ags.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select value={aAl} onChange={(e) => setAAl(e.target.value)}>
              <option value="">All airlines</option>
              {als.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div className="row">
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', margin: 0, fontSize: 13, color: 'var(--fr-ink)' }}>
              <input type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={aExp} onChange={(e) => setAExp(e.target.checked)} />
              Show expired
            </label>
            {aLane ? (
              <button type="button" className="btn sec sm" onClick={() => setALane('')}>
                ✕ Showing one lane — show all
              </button>
            ) : null}
            <span className="mut">
              {ls.length} lane{ls.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
        {ls.length ? (
          ls.map((l) => (
            <div className="card" key={l.key}>
              <h3 style={{ margin: 0 }}>
                ✈️ {l.ol} → {l.dl}
              </h3>
              <span className="mut">
                {l.oc} → {l.dc} · {l.rows.length} rate{l.rows.length > 1 ? 's' : ''} · USD/kg
              </span>
              <div className="tw" style={{ marginTop: 8 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Agent</th>
                      <th>Airline</th>
                      <th>Min</th>
                      {WEIGHT_BREAKS.map(([k, t]) => (
                        <th key={k}>{t}</th>
                      ))}
                      <th>FSC</th>
                      <th>Transit</th>
                      <th>Freq.</th>
                      <th>Valid to</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {l.rows.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <Avatar name={r.agent_name} />
                          {r.agent_name}
                        </td>
                        <td>{r.airline}</td>
                        <td>{money(r.min_charge)}</td>
                        {WEIGHT_BREAKS.map(([k]) => {
                          const v = r.breaks?.[k];
                          const b = l.best[k];
                          const hit = v != null && b && Number(v) === b.f;
                          return (
                            <td key={k} style={hit ? { background: 'var(--fr-hi)' } : undefined}>
                              {v == null ? <span className="mut">–</span> : <b>{money(v)}</b>}
                            </td>
                          );
                        })}
                        <td>{money(r.fsc)}</td>
                        <td>{r.transit_time}</td>
                        <td>{r.frequency}</td>
                        <td>{fmtDate(r.valid_to)}</td>
                        <td>
                          <span className={`pill ${r.stt}`}>{r.stt}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn sec sm"
                            onClick={() => {
                              setAirDraft({
                                ...r,
                                valid_from: dateOnly(r.valid_from),
                                valid_to: dateOnly(r.valid_to),
                              });
                              setAirTab('aform');
                            }}
                          >
                            Update
                          </button>{' '}
                          <button
                            type="button"
                            className="btn sec sm"
                            onClick={async () => {
                              if (!confirm('Delete this air rate?')) return;
                              try {
                                await deleteAirRate(r.id);
                                toast.success('Deleted');
                                invalidate();
                              } catch (e) {
                                toast.error((e as Error).message);
                              }
                            }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        ) : (
          <div className="card empty">No air lanes match.</div>
        )}
      </>
    );
  };

  const renderAirForm = () => {
    const d = airDraft || blankAir();
    const set = (k: string, v: unknown) => setAirDraft({ ...d, [k]: v } as Partial<AirFreightRate>);
    return (
      <div className="card">
        <h2>{d.id ? 'Update air rate' : 'New air rate'}</h2>
        <div className="grid">
          <div>
            <label>Agent *</label>
            <input
              list="fr-air-agents"
              value={d.agent_name || ''}
              onChange={(e) => set('agent_name', e.target.value)}
              placeholder="Select or type agent name"
            />
            <datalist id="fr-air-agents">
              {agents.map((a) => (
                <option key={a.id} value={a.name} />
              ))}
            </datalist>
          </div>
          {(
            [
              ['origin_country', 'Origin country *'],
              ['origin_airport', 'Origin airport *'],
              ['dest_country', 'Destination country *'],
              ['dest_airport', 'Destination airport *'],
              ['airline', 'Airline'],
            ] as const
          ).map(([k, label]) => (
            <div key={k}>
              <label>{label}</label>
              <input value={(d as any)[k] || ''} onChange={(e) => set(k, e.target.value)} />
            </div>
          ))}
          <div>
            <label>Minimum charge</label>
            <input type="number" value={d.min_charge ?? ''} onChange={(e) => set('min_charge', e.target.value === '' ? null : Number(e.target.value))} />
          </div>
          {WEIGHT_BREAKS.map(([k, label]) => (
            <div key={k}>
              <label>Rate {label} (per kg)</label>
              <input
                type="number"
                value={d.breaks?.[k] ?? ''}
                onChange={(e) =>
                  set('breaks', {
                    ...(d.breaks || {}),
                    [k]: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
              />
            </div>
          ))}
          <div>
            <label>Fuel surcharge (per kg)</label>
            <input type="number" value={d.fsc ?? ''} onChange={(e) => set('fsc', e.target.value === '' ? null : Number(e.target.value))} />
          </div>
          {(
            [
              ['transit_time', 'Transit time'],
              ['frequency', 'Frequency'],
              ['via', 'Via'],
              ['remarks', 'Remarks'],
            ] as const
          ).map(([k, label]) => (
            <div key={k}>
              <label>{label}</label>
              <input value={(d as any)[k] || ''} onChange={(e) => set(k, e.target.value)} />
            </div>
          ))}
          <div>
            <label>Validity from *</label>
            <input type="date" value={d.valid_from || ''} onChange={(e) => set('valid_from', e.target.value)} />
          </div>
          <div>
            <label>Validity to *</label>
            <input type="date" value={d.valid_to || ''} onChange={(e) => set('valid_to', e.target.value)} />
          </div>
        </div>
        <p className="row" style={{ marginTop: 14 }}>
          <button type="button" className="btn sec" onClick={() => { setAirDraft(null); setAirTab('areg'); }}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={() => saveAirMut.mutate()} disabled={saveAirMut.isPending}>
            {d.id ? 'Save update' : 'Save air rate'}
          </button>
        </p>
      </div>
    );
  };

  const renderOceanBulk = () => {
    if (!oceanBulk) return <div className="card empty">No extracted rates to review.</div>;
    const setRow = (i: number, patch: Partial<OceanExtractRow>) =>
      setOceanBulk({ ...oceanBulk, rows: oceanBulk.rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) });
    return (
      <div className="card">
        <h2>Review extracted rates</h2>
        <p className="mut">Found {oceanBulk.rows.length} rate line{oceanBulk.rows.length === 1 ? '' : 's'}. Check everything, then save.</p>
        <div className="grid">
          <div>
            <label>Agent</label>
            <input
              list="fr-bulk-agents"
              value={oceanBulk.agent_name}
              onChange={(e) => setOceanBulk({ ...oceanBulk, agent_name: e.target.value, nag: e.target.value })}
              placeholder="Select or type agent name"
            />
            <datalist id="fr-bulk-agents">
              {agents.map((a) => (
                <option key={a.id} value={a.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label>…or new agent name</label>
            <input value={oceanBulk.nag} onChange={(e) => setOceanBulk({ ...oceanBulk, nag: e.target.value })} />
          </div>
          <div>
            <label>Origin country</label>
            <input value={oceanBulk.origin_country} onChange={(e) => setOceanBulk({ ...oceanBulk, origin_country: e.target.value })} />
          </div>
          <div>
            <label>Destination country</label>
            <input value={oceanBulk.dest_country} onChange={(e) => setOceanBulk({ ...oceanBulk, dest_country: e.target.value })} />
          </div>
          <div>
            <label>Validity from</label>
            <input type="date" value={oceanBulk.valid_from} onChange={(e) => setOceanBulk({ ...oceanBulk, valid_from: e.target.value })} />
          </div>
          <div>
            <label>Validity to *</label>
            <input type="date" value={oceanBulk.valid_to} onChange={(e) => setOceanBulk({ ...oceanBulk, valid_to: e.target.value })} />
          </div>
        </div>
        <h3 style={{ marginTop: 16 }}>Agent details</h3>
        <div className="grid">
          <div>
            <label>Country</label>
            <input value={oceanBulk.agent_country} onChange={(e) => setOceanBulk({ ...oceanBulk, agent_country: e.target.value })} />
          </div>
          <div>
            <label>Contact person</label>
            <input value={oceanBulk.agent_contact} onChange={(e) => setOceanBulk({ ...oceanBulk, agent_contact: e.target.value })} />
          </div>
          <div>
            <label>Email</label>
            <input value={oceanBulk.agent_email} onChange={(e) => setOceanBulk({ ...oceanBulk, agent_email: e.target.value })} />
          </div>
          <div>
            <label>Phone</label>
            <input value={oceanBulk.agent_phone} onChange={(e) => setOceanBulk({ ...oceanBulk, agent_phone: e.target.value })} />
          </div>
        </div>
        {oceanBulk.pols.length > 1 ? (
          <p>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, color: 'var(--fr-ink)' }}>
              <input
                type="checkbox"
                style={{ width: 'auto', minHeight: 0 }}
                checked={oceanBulk.split}
                onChange={(e) => setOceanBulk({ ...oceanBulk, split: e.target.checked })}
              />
              Create a separate rate for each POL ({oceanBulk.pols.join(', ')})
            </label>
          </p>
        ) : null}
        <div className="tw" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th>POL</th>
                <th>POD</th>
                <th>Container</th>
                <th>Rate</th>
                <th>Carrier</th>
                <th>Mode</th>
                <th>Valid from</th>
                <th>Valid to</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {oceanBulk.rows.map((r, i) => (
                <tr key={`${r.pol}-${r.pod}-${i}`}>
                  <td>
                    <input value={r.pol} onChange={(e) => setRow(i, { pol: e.target.value })} />
                  </td>
                  <td>
                    <input value={r.pod} onChange={(e) => setRow(i, { pod: e.target.value })} />
                  </td>
                  <td>
                    <input value={r.container} onChange={(e) => setRow(i, { container: e.target.value })} />
                  </td>
                  <td>
                    <input type="number" value={r.rate} onChange={(e) => setRow(i, { rate: Number(e.target.value) })} />
                  </td>
                  <td>
                    <input value={r.carrier} onChange={(e) => setRow(i, { carrier: e.target.value })} />
                  </td>
                  <td>
                    <select value={r.mode} onChange={(e) => setRow(i, { mode: e.target.value as 'FCL' | 'LCL', unit: e.target.value === 'LCL' ? 'RT' : 'Container' })}>
                      <option>FCL</option>
                      <option>LCL</option>
                    </select>
                  </td>
                  <td>
                    <input
                      type="date"
                      value={r.valid_from || oceanBulk.valid_from}
                      onChange={(e) => setRow(i, { valid_from: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="date"
                      value={r.valid_to || oceanBulk.valid_to}
                      onChange={(e) => setRow(i, { valid_to: e.target.value })}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn sec sm"
                      onClick={() => setOceanBulk({ ...oceanBulk, rows: oceanBulk.rows.filter((_, idx) => idx !== i) })}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="row" style={{ marginTop: 12 }}>
          <button type="button" className="btn sec" onClick={() => { setOceanBulk(null); setOceanTab('dashboard'); }}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={() => saveOceanBulkMut.mutate()} disabled={saveOceanBulkMut.isPending}>
            Save {oceanBulk.rows.length} rates
          </button>
        </p>
      </div>
    );
  };

  const renderAirBulk = () => {
    if (!airBulk) return <div className="card empty">No extracted air rates to review.</div>;
    const setRow = (i: number, patch: Partial<AirExtractRow>) =>
      setAirBulk({ ...airBulk, rows: airBulk.rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) });
    return (
      <div className="card">
        <h2>Review extracted air rates</h2>
        <p className="mut">Found {airBulk.rows.length} rate line{airBulk.rows.length === 1 ? '' : 's'}. Check everything, then save.</p>
        <div className="grid">
          <div>
            <label>Agent</label>
            <input
              list="fr-air-bulk-agents"
              value={airBulk.agent_name}
              onChange={(e) => setAirBulk({ ...airBulk, agent_name: e.target.value, nag: e.target.value })}
              placeholder="Select or type agent name"
            />
            <datalist id="fr-air-bulk-agents">
              {agents.map((a) => (
                <option key={a.id} value={a.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label>…or new agent name</label>
            <input value={airBulk.nag} onChange={(e) => setAirBulk({ ...airBulk, nag: e.target.value })} />
          </div>
          <div>
            <label>Validity from</label>
            <input type="date" value={airBulk.valid_from} onChange={(e) => setAirBulk({ ...airBulk, valid_from: e.target.value })} />
          </div>
          <div>
            <label>Validity to *</label>
            <input type="date" value={airBulk.valid_to} onChange={(e) => setAirBulk({ ...airBulk, valid_to: e.target.value })} />
          </div>
        </div>
        <h3 style={{ marginTop: 16 }}>Agent details</h3>
        <div className="grid">
          <div>
            <label>Country</label>
            <input value={airBulk.agent_country} onChange={(e) => setAirBulk({ ...airBulk, agent_country: e.target.value })} />
          </div>
          <div>
            <label>Contact person</label>
            <input value={airBulk.agent_contact} onChange={(e) => setAirBulk({ ...airBulk, agent_contact: e.target.value })} />
          </div>
          <div>
            <label>Email</label>
            <input value={airBulk.agent_email} onChange={(e) => setAirBulk({ ...airBulk, agent_email: e.target.value })} />
          </div>
          <div>
            <label>Phone</label>
            <input value={airBulk.agent_phone} onChange={(e) => setAirBulk({ ...airBulk, agent_phone: e.target.value })} />
          </div>
        </div>
        <div className="tw" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th>From</th>
                <th>To</th>
                <th>Airline</th>
                <th>Min</th>
                {WEIGHT_BREAKS.map(([k, t]) => (
                  <th key={k}>{t}</th>
                ))}
                <th>FSC</th>
                <th>Notes</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {airBulk.rows.map((r, i) => (
                <tr key={`${r.origin_airport}-${r.dest_airport}-${i}`}>
                  <td>
                    <input value={r.origin_airport} onChange={(e) => setRow(i, { origin_airport: e.target.value.toUpperCase() })} />
                  </td>
                  <td>
                    <input value={r.dest_airport} onChange={(e) => setRow(i, { dest_airport: e.target.value.toUpperCase() })} />
                  </td>
                  <td>
                    <input value={r.airline} onChange={(e) => setRow(i, { airline: e.target.value })} />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={r.min_charge ?? ''}
                      onChange={(e) => setRow(i, { min_charge: e.target.value === '' ? null : Number(e.target.value) })}
                    />
                  </td>
                  {WEIGHT_BREAKS.map(([k]) => (
                    <td key={k}>
                      <input
                        type="number"
                        value={r.breaks?.[k] ?? ''}
                        onChange={(e) =>
                          setRow(i, {
                            breaks: { ...(r.breaks || {}), [k]: e.target.value === '' ? null : Number(e.target.value) },
                          })
                        }
                      />
                    </td>
                  ))}
                  <td>
                    <input
                      type="number"
                      value={r.fsc ?? ''}
                      onChange={(e) => setRow(i, { fsc: e.target.value === '' ? null : Number(e.target.value) })}
                    />
                  </td>
                  <td>
                    <input value={r.remarks || ''} onChange={(e) => setRow(i, { remarks: e.target.value })} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn sec sm"
                      onClick={() => setAirBulk({ ...airBulk, rows: airBulk.rows.filter((_, idx) => idx !== i) })}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="row" style={{ marginTop: 12 }}>
          <button type="button" className="btn sec" onClick={() => { setAirBulk(null); setAirTab('adash'); }}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={() => saveAirBulkMut.mutate()} disabled={saveAirBulkMut.isPending}>
            Save {airBulk.rows.length} rates
          </button>
        </p>
      </div>
    );
  };

  const oceanNav: Array<[OceanTab, string]> = [
    ['dashboard', 'Dashboard'],
    ['register', 'Rate Register'],
    ['compare', 'Comparison'],
    ['agents', 'Agents'],
    ['imports', 'Imports'],
  ];
  const airNav: Array<[AirTab, string]> = [
    ['adash', 'Dashboard'],
    ['areg', 'Rate Register'],
    ['agents', 'Agents'],
  ];

  return (
    <div className="frates page-shell">
      <div className="frates-top">
        <button type="button" className="frates-logo" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => setMod(null)}>
          🚢 Freight Rates
        </button>
        {mod ? (
          <>
            <button type="button" className="btn sec" onClick={() => setMod(null)}>
              ← Modules
            </button>
            <b>{mod === 'air' ? '✈️ Air Freight' : '🚢 Ocean Freight'}</b>
            <nav className="frates-nav" aria-label="Freight rates tabs">
              {(mod === 'ocean' ? oceanNav : airNav).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={(mod === 'ocean' ? oceanTab === id : airTab === id) ? 'on' : ''}
                  onClick={() => {
                    if (mod === 'ocean') setOceanTab(id as OceanTab);
                    else setAirTab(id as AirTab);
                  }}
                >
                  {label}
                </button>
              ))}
            </nav>
            <span style={{ flex: 1 }} />
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (mod === 'air') {
                  setAirDraft(blankAir());
                  setAirTab('aform');
                } else {
                  setDraft(blankOcean());
                  setOceanTab('form');
                }
              }}
            >
              {mod === 'air' ? '+ New air rate' : '+ New ocean rate'}
            </button>
          </>
        ) : null}
      </div>

      {!mod && renderHome()}
      {mod === 'ocean' && oceanTab === 'dashboard' && (
        <>
          <Stats items={oceanStats as any} />
          {renderBestOcean()}
          {oceanIntake(true)}
        </>
      )}
      {mod === 'ocean' && oceanTab === 'register' && renderOceanRegister()}
      {mod === 'ocean' && oceanTab === 'compare' && renderCompare()}
      {mod === 'ocean' && oceanTab === 'agents' && renderAgents()}
      {mod === 'ocean' && oceanTab === 'imports' && renderImports()}
      {mod === 'ocean' && oceanTab === 'form' && renderOceanForm()}
      {mod === 'ocean' && oceanTab === 'bulk' && renderOceanBulk()}

      {mod === 'air' && airTab === 'adash' && (
        <>
          <Stats items={airStats as any} />
          {airIntake(true)}
          {renderAirBest()}
        </>
      )}
      {mod === 'air' && airTab === 'areg' && (
        <>
          {airIntake(true)}
          {renderAirRegister()}
        </>
      )}
      {mod === 'air' && airTab === 'agents' && renderAgents()}
      {mod === 'air' && airTab === 'aform' && (
        <>
          {airIntake(true)}
          {renderAirForm()}
        </>
      )}
      {mod === 'air' && airTab === 'abulk' && renderAirBulk()}
    </div>
  );
}
