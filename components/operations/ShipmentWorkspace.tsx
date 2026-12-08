'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { pickFiles, uploadCrmFile } from '@/lib/api/storage';
import {
  SHIPMENT_DOC_TYPES,
  SHIPMENT_MILESTONES,
  addShipmentDocument,
  deleteShipmentDocument,
  deleteShipmentEvent,
  getInquiryShipment,
  milestoneLabel,
  saveShipmentEvent,
  updateShipment,
  type OpsShipment,
  type PipelineInquiry,
  type ShipmentBundle,
  type ShipmentEvent,
  type ShipmentMilestone,
} from '@/lib/api/operations';
import { formatUkDate, formatUkDateTime } from '@/lib/date';

type Tab = 'shipment' | 'documents' | 'tracking';

const OVERVIEW_FIELDS: Array<{ key: keyof OpsShipment; label: string; type?: 'date'; placeholder?: string }> = [
  { key: 'shipment_number', label: 'Shipment no.' },
  { key: 'mode', label: 'Mode', placeholder: 'Air / Ocean / Land / Courier' },
  { key: 'origin', label: 'Origin' },
  { key: 'destination', label: 'Destination' },
  { key: 'etd', label: 'ETD', type: 'date' },
  { key: 'eta', label: 'ETA', type: 'date' },
  { key: 'carrier', label: 'Carrier / agent' },
  { key: 'flight_or_vessel', label: 'Flight / vessel' },
  { key: 'awb_bl', label: 'AWB / BL no.' },
  { key: 'chargeable_weight', label: 'Chargeable weight', placeholder: 'e.g. 120 kg' },
];

function toLocalInput(value?: string | null) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatSize(size?: number | null) {
  if (!size) return '';
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function shipmentStatusText(status?: string | null) {
  return `Won – ${milestoneLabel(status)}`;
}

export function ShipmentWorkspace({ inquiry, onChanged }: { inquiry: PipelineInquiry; onChanged: () => void }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('shipment');
  const queryKey = ['ops-shipment', inquiry.id];
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey,
    queryFn: () => getInquiryShipment(inquiry.id),
    retry: 1,
  });

  const apply = (bundle: ShipmentBundle) => {
    qc.setQueryData(queryKey, bundle);
    onChanged();
  };

  if (isLoading) {
    return (
      <div className="shipws">
        <div className="shipload"><Loader2 className="h-4 w-4 animate-spin" /> Opening shipment…</div>
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="shipws">
        <div className="banner err" style={{ margin: 20 }}>
          <b>Shipment could not be opened.</b> {error instanceof Error ? error.message : ''}
          <div style={{ marginTop: 8 }}><button className="btn sm" type="button" onClick={() => refetch()}>Try again</button></div>
        </div>
      </div>
    );
  }

  const { shipment, events, documents } = data;
  const reached = SHIPMENT_MILESTONES.findIndex((item) => item.id === shipment.status);

  return (
    <div className="shipws">
      <div className="shiphead">
        <div style={{ minWidth: 0 }}>
          <div className="lbl">Shipment</div>
          <div className="idbig">{shipment.shipment_number}</div>
          <div className="route">
            {shipment.origin || shipment.destination ? (
              <span className="lane">{shipment.origin || '—'} → {shipment.destination || '—'}</span>
            ) : null}
            {shipment.mode ? <span>{shipment.mode}</span> : null}
            <span className="pill ship">{shipmentStatusText(shipment.status)}</span>
          </div>
        </div>
        <div className="shipeta">
          <div className="lbl">ETA</div>
          <div className="mono">{shipment.eta ? formatUkDate(shipment.eta) : 'Not set'}</div>
        </div>
      </div>

      <div className="shipprog" aria-label={`Progress: ${milestoneLabel(shipment.status)}`}>
        {SHIPMENT_MILESTONES.map((item, index) => (
          <div key={item.id} className={`step${index <= reached ? ' on' : ''}${index === reached ? ' now' : ''}`}>
            <span className="node" />
            <span className="txt">{item.label}</span>
          </div>
        ))}
      </div>

      <div className="shiptabs">
        <div className="tabs" role="tablist">
          {([['shipment', 'Shipment'], ['documents', `Booking & documents (${documents.length})`], ['tracking', `Tracking (${events.length})`]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
      </div>

      {tab === 'shipment' ? <OverviewTab shipment={shipment} onSaved={apply} /> : null}
      {tab === 'documents' ? <DocumentsTab shipmentId={shipment.id} documents={documents} onSaved={apply} /> : null}
      {tab === 'tracking' ? <TrackingTab shipmentId={shipment.id} events={events} onSaved={apply} /> : null}
    </div>
  );
}

function OverviewTab({ shipment, onSaved }: { shipment: OpsShipment; onSaved: (bundle: ShipmentBundle) => void }) {
  const initial = () => Object.fromEntries(OVERVIEW_FIELDS.map((field) => {
    const value = shipment[field.key];
    return [field.key, field.type === 'date' ? String(value || '').slice(0, 10) : String(value ?? '')];
  })) as Record<string, string>;
  const [form, setForm] = useState<Record<string, string>>(initial);

  useEffect(() => {
    setForm(initial());
  }, [shipment]);

  const dirty = OVERVIEW_FIELDS.some((field) => {
    const value = shipment[field.key];
    const current = field.type === 'date' ? String(value || '').slice(0, 10) : String(value ?? '');
    return current !== form[field.key];
  });

  const saveMut = useMutation({
    mutationFn: () => updateShipment(shipment.id, Object.fromEntries(OVERVIEW_FIELDS.map((field) => [field.key, form[field.key].trim()]))),
    onSuccess: (bundle) => { toast.success('Shipment saved'); onSaved(bundle); },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="sec">
      <div className="sec-h">
        <h3>Shipment details</h3>
        <span className="hint">Filled from the inquiry and combined quote. Edit anything that changed at booking.</span>
      </div>
      <div className="shipgrid">
        {OVERVIEW_FIELDS.map((field) => (
          <label key={field.key} htmlFor={`shp-${field.key}`}>
            <span className="lbl">{field.label}</span>
            <input
              id={`shp-${field.key}`}
              className="field"
              type={field.type || 'text'}
              value={form[field.key]}
              placeholder={field.placeholder}
              onChange={(event) => setForm((prev) => ({ ...prev, [field.key]: event.target.value }))}
            />
          </label>
        ))}
      </div>
      <div className="row" style={{ marginTop: 12, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn sm ghost" type="button" disabled={!dirty || saveMut.isPending} onClick={() => setForm(initial())}>Reset</button>
        <button className="btn sm pri" type="button" disabled={!dirty || saveMut.isPending} onClick={() => saveMut.mutate()}>
          {saveMut.isPending ? 'Saving…' : 'Save shipment'}
        </button>
      </div>
    </div>
  );
}

function DocumentsTab({ shipmentId, documents, onSaved }: { shipmentId: string; documents: ShipmentBundle['documents']; onSaved: (bundle: ShipmentBundle) => void }) {
  const [docType, setDocType] = useState<string>(SHIPMENT_DOC_TYPES[0]);
  const [removing, setRemoving] = useState<string | null>(null);

  const uploadMut = useMutation({
    mutationFn: async () => {
      const files = await pickFiles({ multiple: true });
      if (!files.length) return null;
      let bundle: ShipmentBundle | null = null;
      for (const file of files) {
        const uploaded = await uploadCrmFile(`ops-shipments/${shipmentId}`, file);
        bundle = await addShipmentDocument(shipmentId, { doc_type: docType, file_name: uploaded.file_name || file.name, file_url: uploaded.url, size: uploaded.size ?? file.size });
      }
      return bundle;
    },
    onSuccess: (bundle) => {
      if (!bundle) return;
      toast.success('Document added');
      onSaved(bundle);
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const deleteMut = useMutation({
    mutationFn: (docId: string) => deleteShipmentDocument(shipmentId, docId),
    onSuccess: (bundle) => { setRemoving(null); toast.success('Document removed'); onSaved(bundle); },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="sec">
      <div className="sec-h">
        <h3>Booking &amp; documents</h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select className="field" value={docType} onChange={(event) => setDocType(event.target.value)} aria-label="Document type">
            {SHIPMENT_DOC_TYPES.map((item) => <option key={item}>{item}</option>)}
          </select>
          <button className="btn sm pri" type="button" disabled={uploadMut.isPending} onClick={() => uploadMut.mutate()}>
            {uploadMut.isPending ? 'Uploading…' : 'Upload'}
          </button>
        </div>
      </div>
      {documents.length ? (
        <table className="shiptable">
          <thead>
            <tr><th>Type</th><th>File</th><th>Added</th><th /></tr>
          </thead>
          <tbody>
            {documents.map((doc) => (
              <tr key={doc.id}>
                <td><span className="pill">{doc.doc_type}</span></td>
                <td className="fname">
                  <a href={doc.file_url} target="_blank" rel="noreferrer">{doc.file_name}</a>
                  {doc.size ? <span className="hint"> · {formatSize(doc.size)}</span> : null}
                </td>
                <td className="hint">{formatUkDateTime(doc.created_at)}{doc.uploaded_by_name ? ` · ${doc.uploaded_by_name}` : ''}</td>
                <td className="acts">
                  {removing === doc.id ? (
                    <>
                      <button className="btn sm" type="button" onClick={() => setRemoving(null)}>Keep</button>
                      <button className="btn sm danger" type="button" disabled={deleteMut.isPending} onClick={() => deleteMut.mutate(doc.id)}>Remove</button>
                    </>
                  ) : (
                    <button className="btn sm ghost" type="button" onClick={() => setRemoving(doc.id)}>Remove</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="hint" style={{ margin: 0 }}>No documents yet. Pick a type, then upload the booking confirmation, AWB/BL, invoice or packing list.</p>
      )}
    </div>
  );
}

type EventDraft = { milestone: ShipmentMilestone; event_at: string; location: string; remark: string };

function nextMilestone(events: ShipmentEvent[]): ShipmentMilestone {
  const furthest = Math.max(-1, ...events.map((event) => SHIPMENT_MILESTONES.findIndex((item) => item.id === event.milestone)));
  return SHIPMENT_MILESTONES[Math.min(furthest + 1, SHIPMENT_MILESTONES.length - 1)].id;
}

function TrackingTab({ shipmentId, events, onSaved }: { shipmentId: string; events: ShipmentEvent[]; onSaved: (bundle: ShipmentBundle) => void }) {
  const blank = (): EventDraft => ({ milestone: nextMilestone(events), event_at: toLocalInput(), location: '', remark: '' });
  const [draft, setDraft] = useState<EventDraft>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState<EventDraft | null>(null);

  useEffect(() => {
    setDraft((prev) => ({ ...prev, milestone: nextMilestone(events) }));
  }, [events]);

  const payload = (value: EventDraft) => {
    const when = new Date(value.event_at);
    if (Number.isNaN(when.getTime())) throw new Error('Pick a valid date and time');
    return { milestone: value.milestone, event_at: when.toISOString(), location: value.location.trim() || null, remark: value.remark.trim() || null };
  };

  const addMut = useMutation({
    mutationFn: () => saveShipmentEvent(shipmentId, payload(draft)),
    onSuccess: (bundle) => {
      toast.success('Tracking update added');
      setDraft({ milestone: nextMilestone(bundle.events), event_at: toLocalInput(), location: '', remark: '' });
      onSaved(bundle);
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const editMut = useMutation({
    mutationFn: () => saveShipmentEvent(shipmentId, payload(edit!), editingId!),
    onSuccess: (bundle) => { toast.success('Tracking update saved'); setEditingId(null); setEdit(null); onSaved(bundle); },
    onError: (err: Error) => toast.error(err.message),
  });
  const deleteMut = useMutation({
    mutationFn: (eventId: string) => deleteShipmentEvent(shipmentId, eventId),
    onSuccess: (bundle) => { toast.success('Tracking update removed'); onSaved(bundle); },
    onError: (err: Error) => toast.error(err.message),
  });

  const milestoneSelect = (value: ShipmentMilestone, onChange: (next: ShipmentMilestone) => void, id?: string) => (
    <select id={id} className="field" value={value} onChange={(event) => onChange(event.target.value as ShipmentMilestone)}>
      {SHIPMENT_MILESTONES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
    </select>
  );

  return (
    <div className="sec">
      <div className="sec-h">
        <h3>Tracking</h3>
        <span className="hint">Add milestones as the carrier or agent confirms them. The progress bar follows the furthest milestone.</span>
      </div>
      <div className="trackform">
        <label htmlFor="trk-ms"><span className="lbl">Milestone</span>{milestoneSelect(draft.milestone, (milestone) => setDraft((prev) => ({ ...prev, milestone })), 'trk-ms')}</label>
        <label htmlFor="trk-at"><span className="lbl">Date &amp; time</span><input id="trk-at" className="field" type="datetime-local" value={draft.event_at} onChange={(event) => setDraft((prev) => ({ ...prev, event_at: event.target.value }))} /></label>
        <label htmlFor="trk-loc"><span className="lbl">Location</span><input id="trk-loc" className="field" value={draft.location} placeholder="e.g. Shanghai PVG" onChange={(event) => setDraft((prev) => ({ ...prev, location: event.target.value }))} /></label>
        <label htmlFor="trk-rm" className="grow"><span className="lbl">Remark</span><input id="trk-rm" className="field" value={draft.remark} placeholder="e.g. Flight CA1234 departed on time" onChange={(event) => setDraft((prev) => ({ ...prev, remark: event.target.value }))} /></label>
        <button className="btn sm pri" type="button" disabled={addMut.isPending || !draft.event_at} onClick={() => addMut.mutate()}>Add update</button>
      </div>
      {events.length ? (
        <table className="shiptable">
          <thead>
            <tr><th>Milestone</th><th>When</th><th>Location</th><th>Remark</th><th /></tr>
          </thead>
          <tbody>
            {events.map((event) => editingId === event.id && edit ? (
              <tr key={event.id} className="editing">
                <td>{milestoneSelect(edit.milestone, (milestone) => setEdit({ ...edit, milestone }))}</td>
                <td><input className="field" type="datetime-local" value={edit.event_at} onChange={(e) => setEdit({ ...edit, event_at: e.target.value })} /></td>
                <td><input className="field" value={edit.location} onChange={(e) => setEdit({ ...edit, location: e.target.value })} /></td>
                <td><input className="field" value={edit.remark} onChange={(e) => setEdit({ ...edit, remark: e.target.value })} /></td>
                <td className="acts">
                  <button className="btn sm" type="button" onClick={() => { setEditingId(null); setEdit(null); }}>Cancel</button>
                  <button className="btn sm pri" type="button" disabled={editMut.isPending} onClick={() => editMut.mutate()}>Save</button>
                </td>
              </tr>
            ) : (
              <tr key={event.id}>
                <td><b>{milestoneLabel(event.milestone)}</b></td>
                <td className="mono">{formatUkDateTime(event.event_at)}</td>
                <td>{event.location || <span className="hint">—</span>}</td>
                <td>
                  {event.remark || <span className="hint">—</span>}
                  {event.created_by_name ? <div className="hint">by {event.created_by_name}</div> : null}
                </td>
                <td className="acts">
                  <button className="btn sm ghost" type="button" onClick={() => { setEditingId(event.id); setEdit({ milestone: event.milestone, event_at: toLocalInput(event.event_at), location: event.location || '', remark: event.remark || '' }); }}>Edit</button>
                  <button className="btn sm ghost" type="button" disabled={deleteMut.isPending} onClick={() => deleteMut.mutate(event.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="hint" style={{ margin: '12px 0 0' }}>No tracking updates yet. Start with Booking confirmed once the carrier confirms.</p>
      )}
    </div>
  );
}
