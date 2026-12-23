'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Copy, Loader2 } from 'lucide-react';
import { permanentStorageUrl, pickFiles, uploadCrmFile } from '@/lib/api/storage';
import { getEnquiry, updateEnquiry } from '@/lib/api/enquiries';
import {
  addOperationsAgent,
  assignOperationsPeople,
  chooseOperationsBest,
  closeOperationsEnquiry,
  deleteOperationsAgentSend,
  deleteOperationsEnquiry,
  joinOperationsEnquiry,
  postInquiryUpdate,
  saveOperationsPricing,
  saveOperationsRate,
  type AgentSend,
  type DirectoryAgent,
  type PipelineInquiry,
} from '@/lib/api/operations';
import { AgePill, Avatar, StatusPill } from '@/components/operations/bits';
import { AGENT_MODES, agentCountries, formatRoute, matchesAgentFilter, parsePricingNotes, quoteText } from '@/components/operations/opsVisual';
import { formatUkDate, formatUkDateTime } from '@/lib/date';
import { opsFontClass } from '@/components/operations/opsFonts';
import { ShipmentWorkspace } from '@/components/operations/ShipmentWorkspace';
import { FreightRateSuggest } from '@/components/operations/FreightRateSuggest';
import { openFilePreview } from '@/components/files/FilePreview';

export function InquiryDrawer({
  inquiry,
  userId,
  isSuperAdmin,
  team,
  agents,
  onChanged,
  onDismiss,
}: {
  inquiry: PipelineInquiry | null;
  userId?: string;
  isSuperAdmin?: boolean;
  team: Array<{ user_id: string; full_name: string }>;
  agents: DirectoryAgent[];
  onChanged: () => void;
  onDismiss: () => void;
}) {
  if (!inquiry || typeof document === 'undefined') return null;
  const won = inquiry.column === 'shipment';
  const body = (
    <DrawerBody
      inquiry={inquiry}
      userId={userId}
      isSuperAdmin={isSuperAdmin}
      team={team}
      agents={agents}
      onChanged={onChanged}
      onDismiss={onDismiss}
    />
  );
  return createPortal(
    <div className={`${opsFontClass} ops`}>
      <div className="dscrim" onMouseDown={onDismiss} />
      <aside className={won ? 'drawer wide' : 'drawer'} role="dialog" aria-label={`Inquiry ${inquiry.enquiry_number}`}>
        {won ? (
          <div className="dsplit">
            <ShipmentWorkspace inquiry={inquiry} onChanged={onChanged} />
            <div className="dside">{body}</div>
          </div>
        ) : body}
      </aside>
    </div>,
    document.body,
  );
}

function DrawerBody({
  inquiry,
  userId,
  isSuperAdmin,
  team,
  agents,
  onChanged,
  onDismiss,
}: {
  inquiry: PipelineInquiry;
  userId?: string;
  isSuperAdmin?: boolean;
  team: Array<{ user_id: string; full_name: string }>;
  agents: DirectoryAgent[];
  onChanged: () => void;
  onDismiss: () => void;
}) {
  const qc = useQueryClient();
  const { data: enquiry, isLoading, isError } = useQuery({
    queryKey: ['enquiry', inquiry.id],
    queryFn: () => getEnquiry(inquiry.id),
    retry: 1,
  });
  const [editing, setEditing] = useState(false);
  const [customer, setCustomer] = useState('');
  const [title, setTitle] = useState('');
  const [requirement, setRequirement] = useState('');
  const [email, setEmail] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [notes, setNotes] = useState('');
  const [company, setCompany] = useState('');
  const [contact, setContact] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [agentCountry, setAgentCountry] = useState('');
  const [agentMode, setAgentMode] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [pickCountry, setPickCountry] = useState('');
  const [pickMode, setPickMode] = useState('');
  const [showAllSaved, setShowAllSaved] = useState(false);
  const [update, setUpdate] = useState('');
  const [assignedIds, setAssignedIds] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<'delete' | null>(null);
  const [closeOutcome, setCloseOutcome] = useState('Closed');
  const [closeRemark, setCloseRemark] = useState('');
  const [profit, setProfit] = useState('');
  const [finalQuote, setFinalQuote] = useState('');
  const [quoteSent, setQuoteSent] = useState(false);
  const [quoteSentAt, setQuoteSentAt] = useState('');
  const [revisedQuote, setRevisedQuote] = useState('');
  const [revisedProfit, setRevisedProfit] = useState('');
  const [revisedSent, setRevisedSent] = useState(false);
  const [revisedAt, setRevisedAt] = useState('');

  useEffect(() => {
    setCustomer(enquiry?.prospect_name || inquiry.prospect_name || '');
    setTitle(enquiry?.title || inquiry.title || '');
    setRequirement(enquiry?.requirement || inquiry.requirement || '');
    setEmail(enquiry?.client_email || '');
    setDeadline(enquiry?.deadline ? enquiry.deadline.slice(0, 10) : '');
    setPriority(enquiry?.priority || 'medium');
    setNotes(enquiry?.notes || inquiry.notes || '');
    const pricing = parsePricingNotes(enquiry?.client_price_notes || inquiry.client_price_notes);
    setProfit(pricing.profit);
    setFinalQuote(pricing.final);
    setQuoteSent(pricing.sent);
    setQuoteSentAt(pricing.sentAt);
    setRevisedQuote(pricing.revised);
    setRevisedProfit(pricing.revisedProfit);
    setRevisedSent(pricing.revisedSent);
    setRevisedAt(pricing.revisedAt);
  }, [enquiry, inquiry.id, inquiry.client_price_notes, inquiry.prospect_name, inquiry.title, inquiry.requirement, inquiry.notes]);

  useEffect(() => {
    setAssignedIds(inquiry.operators.map((operator) => operator.user_id));
  }, [inquiry.id, inquiry.operators]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  const working = inquiry.operators.some((operator) => operator.user_id === userId) || Boolean(isSuperAdmin);
  const closed = inquiry.column === 'closed' || inquiry.column === 'shipment';
  const bests = inquiry.sends.filter((send) => send.is_best);
  const route = formatRoute(inquiry);
  const customerName = inquiry.prospect_name || inquiry.title || 'Inquiry';

  const refreshEnquiry = () => {
    qc.invalidateQueries({ queryKey: ['enquiry', inquiry.id] });
    onChanged();
  };

  const saveMut = useMutation({
    mutationFn: () => updateEnquiry(inquiry.id, {
      prospect_name: customer.trim() || null,
      title: title.trim() || null,
      requirement: requirement.trim(),
      client_email: email.trim() || null,
      deadline: deadline || null,
      priority,
      notes: notes.trim() || null,
    }),
    onSuccess: () => { toast.success('Inquiry saved'); setEditing(false); refreshEnquiry(); },
    onError: (error: Error) => toast.error(error.message),
  });
  const assignMut = useMutation({
    mutationFn: () => assignOperationsPeople(inquiry.id, assignedIds),
    onSuccess: () => { toast.success('People on this inquiry updated'); onChanged(); },
    onError: (error: Error) => toast.error(error.message),
  });
  const joinMut = useMutation({
    mutationFn: () => joinOperationsEnquiry(inquiry.id),
    onSuccess: () => { toast.success('You are working this enquiry'); onChanged(); },
    onError: (error: Error) => toast.error(error.message),
  });
  const agentMut = useMutation({
    mutationFn: (mode: 'typed' | 'saved') => addOperationsAgent(inquiry.id, mode === 'saved'
      ? { saved_agent_ids: picked }
      : { agent_name: company.trim(), contact_name: contact.trim() || null, contact_email: agentEmail.trim() || null, contact_phone: agentPhone.trim() || null, country: agentCountry.trim() || null, mode: agentMode || null }),
    onSuccess: () => { setCompany(''); setContact(''); setAgentEmail(''); setAgentPhone(''); setAgentCountry(''); setAgentMode(''); setPicked([]); toast.success('Agent added'); onChanged(); },
    onError: (error: Error) => toast.error(error.message),
  });
  const updateMut = useMutation({
    mutationFn: () => postInquiryUpdate(inquiry.id, update.trim()),
    onSuccess: () => { setUpdate(''); onChanged(); },
    onError: (error: Error) => toast.error(error.message),
  });
  const closeMut = useMutation({
    mutationFn: () => closeOperationsEnquiry(inquiry.id, { outcome: closeOutcome, remark: closeRemark.trim() || null }),
    onSuccess: () => {
      setConfirm(null);
      setCloseRemark('');
      if (closeOutcome === 'Won') {
        toast.success('Won — shipment opened');
        qc.invalidateQueries({ queryKey: ['ops-shipment', inquiry.id] });
      } else {
        toast.success(closed ? 'Outcome updated' : 'Inquiry closed');
        onDismiss();
      }
      onChanged();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const pricingMut = useMutation({
    mutationFn: (kind?: 'save' | 'send' | 'save-revised' | 'send-revised') => {
      const now = new Date().toISOString();
      const sending = kind === 'send';
      const sendingRevised = kind === 'send-revised';
      return saveOperationsPricing(inquiry.id, {
        profit: profit.trim(),
        final: finalQuote.trim(),
        sent: sending || sendingRevised ? true : quoteSent,
        sent_at: sending ? now : quoteSentAt || undefined,
        revised: revisedQuote.trim() || undefined,
        revised_profit: revisedProfit.trim() || undefined,
        revised_at: sendingRevised ? now : (revisedQuote.trim() || revisedProfit.trim() ? (revisedAt || now) : undefined),
        revised_sent: sendingRevised ? true : revisedSent,
      });
    },
    onSuccess: (_data, kind) => {
      if (kind === 'send') {
        setQuoteSent(true);
        setQuoteSentAt(new Date().toISOString());
        if (finalQuote.trim()) navigator.clipboard.writeText(finalQuote).catch(() => undefined);
        toast.success('Quote marked as sent');
      } else if (kind === 'send-revised') {
        setQuoteSent(true);
        setRevisedSent(true);
        setRevisedAt(new Date().toISOString());
        if (revisedQuote.trim()) navigator.clipboard.writeText(revisedQuote).catch(() => undefined);
        toast.success('Revised quote marked as sent');
      } else if (kind === 'save-revised') {
        toast.success('Revised profit and quote saved');
      } else {
        toast.success('Profit and final quote saved');
      }
      refreshEnquiry();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const deleteMut = useMutation({
    mutationFn: () => deleteOperationsEnquiry(inquiry.id),
    onSuccess: () => { toast.success('Inquiry deleted'); setConfirm(null); onDismiss(); onChanged(); },
    onError: (error: Error) => toast.error(error.message),
  });

  const pickCountries = useMemo(() => agentCountries(agents), [agents]);
  const { pickable, savedCompanyCount } = useMemo(() => {
    const filtered = agents.filter((agent) => matchesAgentFilter(agent, pickCountry, pickMode));
    const ranked = [...filtered].sort((a, b) => {
      const newest = new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      if (newest) return newest;
      return (b.requests || 0) - (a.requests || 0);
    });
    const companyKeys = [...new Set(ranked.map((agent) => agent.company_name.trim().toLowerCase()).filter(Boolean))];
    const shownKeys = new Set(showAllSaved ? companyKeys : companyKeys.slice(0, 8));
    return {
      pickable: ranked.filter((agent) => shownKeys.has(agent.company_name.trim().toLowerCase())),
      savedCompanyCount: companyKeys.length,
    };
  }, [agents, pickCountry, pickMode, showAllSaved]);

  const grouped = inquiry.sends.reduce<Record<string, AgentSend[]>>((acc, send) => {
    (acc[send.user_name] ||= []).push(send);
    return acc;
  }, {});

  return (
    <>
      <div className="dh">
        <div style={{ minWidth: 0 }}>
          <div className="lbl">Inquiry ID</div>
          <div className="idbig">{inquiry.enquiry_number}</div>
          <div className="cust">{customerName}</div>
          <div className="route">
            {route ? <span className="lane">{route}</span> : null}
            <StatusPill column={inquiry.column} shipmentStatus={inquiry.shipment?.status} />
            <AgePill createdAt={inquiry.created_at} />
            <span>Inquiry date {formatUkDate(inquiry.created_at)}</span>
            <Link href={`/dashboard/enquiries/${inquiry.id}`}>Open in CRM ↗</Link>
          </div>
        </div>
        <div className="acts">
          {isSuperAdmin ? <button type="button" className="btn sm danger" onClick={() => setConfirm('delete')}>Delete</button> : null}
          <button type="button" className="btn ghost" aria-label="Close" onClick={onDismiss}>✕</button>
        </div>
      </div>
      {confirm === 'delete' ? (
        <div className="delbar">
          <span>Delete <b className="mono">{inquiry.enquiry_number}</b>? This removes it from Enquiries too.</span>
          <span className="acts">
            <button type="button" className="btn sm" onClick={() => setConfirm(null)}>Keep it</button>
            <button type="button" className="btn sm delyes" onClick={() => deleteMut.mutate()}>Delete inquiry</button>
          </span>
        </div>
      ) : null}

      <div>
        {isLoading && !enquiry && !isError ? (
          <div className="empty"><h3>Loading…</h3></div>
        ) : (
          <>
            <div className="sec">
              <div className="sec-h">
                <h3>Assigned to</h3>
                {isSuperAdmin ? (
                  <button type="button" className="btn sm pri" disabled={assignMut.isPending} onClick={() => assignMut.mutate()}>Save people</button>
                ) : (
                  <span className="hint">Who works this inquiry</span>
                )}
              </div>
              {isSuperAdmin ? (
                <div className="team">
                  {team.map((person) => {
                    const on = assignedIds.includes(person.user_id);
                    return (
                      <button
                        key={person.user_id}
                        type="button"
                        className="tchip"
                        aria-pressed={on}
                        onClick={() => setAssignedIds((current) => (on ? current.filter((id) => id !== person.user_id) : [...current, person.user_id]))}
                      >
                        <Avatar name={person.full_name} size="s" />
                        {person.full_name}
                      </button>
                    );
                  })}
                </div>
              ) : working && inquiry.operators.some((operator) => operator.user_id === userId) ? (
                <div className="team">
                  {inquiry.operators.map((operator) => (
                    <span key={operator.user_id} className="tchip">
                      <Avatar name={operator.full_name} size="s" />
                      {operator.full_name}
                    </span>
                  ))}
                </div>
              ) : (
                <button type="button" className="btn" disabled={joinMut.isPending} onClick={() => joinMut.mutate()}>Join this inquiry</button>
              )}
            </div>

            <div className="sec">
              <div className="sec-h"><h3>{bests.length > 1 ? 'Combined quote' : 'Final quote'}</h3></div>
              {bests.length ? (
                <>
                  <div className="achips" aria-label="Agents in this quote">
                    {bests.map((send) => (
                      <span key={send.id} className="achip">{send.agent_name}</span>
                    ))}
                  </div>
                  {bests.map((send) => (
                    <div className="best" key={send.id}>
                      <div>
                        <div className="lbl">Agent</div>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{send.agent_name}</div>
                        {send.contact_name ? <div>{send.contact_name}</div> : null}
                        <div className="hint">selected by {send.user_name}</div>
                      </div>
                      <div className="qtext best-q">{quoteText(send.notes, send.quoted_price, send.currency) || (send.rate_screenshot_url ? 'Screenshot attached' : '—')}</div>
                    </div>
                  ))}
                  {working ? (
                    <div className="pricing">
                      <div className="pgrid">
                        <label>
                          <span className="lbl">Profit</span>
                          <input className="field" value={profit} onChange={(event) => setProfit(event.target.value)} placeholder="e.g. USD 150 or 0.25/kg" />
                        </label>
                        <label>
                          <span className="lbl">One final quote with profit</span>
                          <textarea className="field qpaste" rows={5} value={finalQuote} onChange={(event) => setFinalQuote(event.target.value)} placeholder="The quote you send to the customer, profit included" />
                        </label>
                      </div>
                      <div className="pacts">
                        <button
                          className="btn sm ghost"
                          type="button"
                          onClick={() => setFinalQuote(bests.map((send) => `— ${send.agent_name} —\n${quoteText(send.notes, send.quoted_price, send.currency)}`).join('\n\n'))}
                        >
                          Start from selected rates
                        </button>
                        {finalQuote ? <button className="btn sm ghost" type="button" onClick={() => navigator.clipboard.writeText(finalQuote)}>Copy final quote</button> : null}
                        <span className="spacer" />
                        <button className="btn sm pri" type="button" disabled={pricingMut.isPending} onClick={() => pricingMut.mutate('save')}>Save profit &amp; final quote</button>
                      </div>
                      <div className="pacts">
                        {quoteSent ? (
                          <span className="pill sent">Quote sent{quoteSentAt ? ` · ${formatUkDateTime(quoteSentAt)}` : ''}</span>
                        ) : null}
                        <button
                          className="btn sm pri"
                          type="button"
                          disabled={pricingMut.isPending || !finalQuote.trim()}
                          onClick={() => pricingMut.mutate('send')}
                        >
                          {quoteSent ? 'Send quote again' : 'Send quote'}
                        </button>
                        {enquiry?.client_email && finalQuote.trim() ? (
                          <a className="btn sm ghost" href={`mailto:${encodeURIComponent(enquiry.client_email)}?subject=${encodeURIComponent(`Quote ${inquiry.enquiry_number}`)}&body=${encodeURIComponent(finalQuote)}`}>
                            Open email
                          </a>
                        ) : null}
                      </div>
                      <div className="pgrid" style={{ marginTop: 14 }}>
                        <label>
                          <span className="lbl">Revised profit</span>
                          <input
                            className="field"
                            value={revisedProfit}
                            onChange={(event) => setRevisedProfit(event.target.value)}
                            placeholder="e.g. USD 120 or 0.20/kg"
                          />
                        </label>
                        <label>
                          <span className="lbl">Revised quote with profit</span>
                          <textarea
                            className="field qpaste"
                            rows={5}
                            value={revisedQuote}
                            onChange={(event) => setRevisedQuote(event.target.value)}
                            placeholder="Paste the revised quote for the customer, with revised profit included"
                          />
                        </label>
                      </div>
                      <div className="pacts">
                        {revisedSent ? (
                          <span className="pill rev">Revised sent{revisedAt ? ` · ${formatUkDateTime(revisedAt)}` : ''}</span>
                        ) : null}
                        <button
                          className="btn sm ghost"
                          type="button"
                          disabled={!profit.trim() && !finalQuote.trim()}
                          onClick={() => {
                            if (profit.trim()) setRevisedProfit(profit);
                            if (finalQuote.trim()) setRevisedQuote(finalQuote);
                          }}
                        >
                          Start from profit &amp; final quote
                        </button>
                        {revisedQuote ? <button className="btn sm ghost" type="button" onClick={() => navigator.clipboard.writeText(revisedQuote)}>Copy revised quote</button> : null}
                        <span className="spacer" />
                        <button
                          className="btn sm"
                          type="button"
                          disabled={pricingMut.isPending || (!revisedQuote.trim() && !revisedProfit.trim())}
                          onClick={() => pricingMut.mutate('save-revised')}
                        >
                          Save revised profit &amp; quote
                        </button>
                        <button className="btn sm pri" type="button" disabled={pricingMut.isPending || !revisedQuote.trim()} onClick={() => pricingMut.mutate('send-revised')}>
                          {revisedSent ? 'Send revised again' : 'Send revised quote'}
                        </button>
                        {enquiry?.client_email && revisedQuote.trim() ? (
                          <a className="btn sm ghost" href={`mailto:${encodeURIComponent(enquiry.client_email)}?subject=${encodeURIComponent(`Revised quote ${inquiry.enquiry_number}`)}&body=${encodeURIComponent(revisedQuote)}`}>
                            Open email
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </>
              ) : <p className="hint" style={{ margin: 0 }}>When rates come back, add one or more agents to the combined quote. The customer still gets one final quote.</p>}
              {working ? (
                <div className="closebox" style={{ marginTop: 12 }}>
                  <div className="lbl" style={{ marginBottom: 8 }}>
                    {closed ? `Update outcome${inquiry.outcome ? ` · now ${inquiry.outcome.split(' — ')[0]}` : ''}` : 'Close this inquiry'}
                  </div>
                  <div className="closeform">
                    <label htmlFor="clStatus">
                      <span className="lbl">Outcome</span>
                      <select className="field" id="clStatus" value={closeOutcome} onChange={(event) => setCloseOutcome(event.target.value)}>
                        {['Won', 'Closed', 'Lost', 'No response', 'Follow-up closed'].map((item) => <option key={item}>{item}</option>)}
                      </select>
                    </label>
                    <label htmlFor="clRemark" className="grow">
                      <span className="lbl">Remark</span>
                      <textarea
                        className="field"
                        id="clRemark"
                        rows={2}
                        value={closeRemark}
                        onChange={(event) => setCloseRemark(event.target.value)}
                        placeholder={closeOutcome === 'Won' ? 'e.g. Customer confirmed booking on the combined rate' : 'e.g. Customer went with another forwarder at a lower rate / No reply after 3 follow-ups'}
                      />
                    </label>
                    <button className={closeOutcome === 'Won' ? 'btn pri' : 'btn'} type="button" disabled={closeMut.isPending} onClick={() => closeMut.mutate()}>
                      {closeOutcome === 'Won' ? 'Mark as won' : closed ? 'Update outcome' : 'Close inquiry'}
                    </button>
                  </div>
                  {closeOutcome === 'Won' && !closed ? <p className="hint" style={{ margin: '8px 0 0' }}>A shipment opens with route, mode, weight and carrier filled from this inquiry.</p> : null}
                </div>
              ) : null}
            </div>

            <FreightRateSuggest
              routeText={route}
              requirement={enquiry?.requirement || inquiry.requirement}
              sends={inquiry.sends}
              canApply={working && !closed}
              onApplied={refreshEnquiry}
            />

            <div className="sec">
              <div className="sec-h">
                <h3>Agents &amp; quotes</h3>
                <span className="hint">{inquiry.rates_received} of {inquiry.sends.length} quotes received</span>
              </div>
              {working ? (
                <>
                  <div className="agform">
                    <input
                      className="field"
                      list="ops-agent-companies"
                      value={company}
                      onChange={(event) => {
                        const value = event.target.value;
                        setCompany(value);
                        const matches = agents.filter((agent) => agent.company_name.toLowerCase() === value.trim().toLowerCase());
                        if (matches.length === 1) {
                          setContact(matches[0].contact_name || '');
                          setAgentEmail(matches[0].email || '');
                          setAgentPhone(matches[0].phone || '');
                          setAgentCountry(matches[0].country || '');
                          setAgentMode(matches[0].mode || '');
                        }
                      }}
                      placeholder="Agent company"
                      aria-label="Agent company"
                    />
                    <datalist id="ops-agent-companies">{[...new Set(agents.map((agent) => agent.company_name))].map((name) => <option key={name} value={name} />)}</datalist>
                    <input
                      className="field"
                      list="ops-agent-contacts"
                      value={contact}
                      onChange={(event) => {
                        const value = event.target.value;
                        setContact(value);
                        const match = agents.find((agent) =>
                          agent.company_name.toLowerCase() === company.trim().toLowerCase()
                          && (agent.contact_name || '').toLowerCase() === value.trim().toLowerCase(),
                        );
                        if (match) {
                          setAgentEmail(match.email || '');
                          setAgentPhone(match.phone || '');
                          setAgentCountry(match.country || '');
                          setAgentMode(match.mode || '');
                        }
                      }}
                      placeholder="Contact person"
                      aria-label="Contact person"
                    />
                    <datalist id="ops-agent-contacts">
                      {agents
                        .filter((agent) => !company.trim() || agent.company_name.toLowerCase() === company.trim().toLowerCase())
                        .filter((agent) => agent.contact_name)
                        .map((agent) => <option key={agent.id} value={agent.contact_name || ''} />)}
                    </datalist>
                    <input className="field" type="email" value={agentEmail} onChange={(event) => setAgentEmail(event.target.value)} placeholder="Email" aria-label="Agent email" />
                    <input className="field" type="tel" value={agentPhone} onChange={(event) => setAgentPhone(event.target.value)} placeholder="Phone" aria-label="Agent phone number" />
                    <input className="field" value={agentCountry} onChange={(event) => setAgentCountry(event.target.value)} placeholder="Country" aria-label="Country" />
                    <select className="field" value={agentMode} onChange={(event) => setAgentMode(event.target.value)} aria-label="Mode">
                      <option value="">Mode</option>
                      {AGENT_MODES.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                    <button type="button" className="btn pri" disabled={agentMut.isPending || company.trim().length < 2} onClick={() => agentMut.mutate('typed')}>Add agent</button>
                  </div>
                  {agents.length > 0 ? (
                    <div className="pickbox">
                      <div className="pickhead">
                        <span className="lbl">Or pick saved agents (select several)</span>
                        <label className="chk" htmlFor="pickCountry">
                          Country{' '}
                          <select className="field sel" id="pickCountry" value={pickCountry} onChange={(event) => setPickCountry(event.target.value)}>
                            <option value="">Any country</option>
                            {pickCountries.map((item) => <option key={item} value={item}>{item}</option>)}
                          </select>
                        </label>
                        <label className="chk" htmlFor="pickMode">
                          Mode{' '}
                          <select className="field sel" id="pickMode" value={pickMode} onChange={(event) => setPickMode(event.target.value)}>
                            <option value="">Any mode</option>
                            {AGENT_MODES.map((item) => <option key={item} value={item}>{item}</option>)}
                          </select>
                        </label>
                        {savedCompanyCount > 8 ? (
                          <button type="button" className="btn sm ghost" onClick={() => setShowAllSaved((value) => !value)}>
                            {showAllSaved ? 'Show recent 8' : `Show all ${savedCompanyCount}`}
                          </button>
                        ) : null}
                        <button type="button" className="btn sm pri" disabled={!picked.length || agentMut.isPending} onClick={() => agentMut.mutate('saved')}>Add {picked.length || ''} selected</button>
                      </div>
                      <div className="quick">
                        {pickable.length ? pickable.map((agent) => {
                          const on = picked.includes(agent.id);
                          return (
                            <button key={agent.id} type="button" className="qchip" aria-pressed={on} onClick={() => setPicked((current) => (on ? current.filter((id) => id !== agent.id) : [...current, agent.id]))}>
                              {agent.company_name}{agent.contact_name ? ` · ${agent.contact_name}` : ''}{[agent.country, agent.mode].filter(Boolean).length ? ` · ${[agent.country, agent.mode].filter(Boolean).join(' · ')}` : ''}
                            </button>
                          );
                        }) : <p className="hint" style={{ margin: 0 }}>No saved agents match that country and mode.</p>}
                      </div>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="hint">Join this inquiry to add agents and rates.</p>
              )}
              {Object.entries(grouped).map(([name, sends]) => (
                <div key={name} className="by">
                  <div className="by-h"><Avatar name={name} size="s" /> {name} <span>{sends.length} agent{sends.length === 1 ? '' : 's'}</span></div>
                  <div className="tbl-wrap">
                    <table>
                      <thead>
                        <tr>
                          {['Agent · contact · country · mode · email · phone', 'Quote', ''].map((heading) => <th key={heading || 'a'}>{heading}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {sends.map((send) => (
                          <SendRow key={send.id} send={send} canQuote={working} canManage={working} onChanged={onChanged} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
              {!Object.keys(grouped).length ? <p className="hint">No agents contacted yet.</p> : null}
            </div>

            <div className="sec">
              <div className="sec-h">
                <h3>Details</h3>
                {working ? <button type="button" className="btn sm" onClick={() => setEditing((value) => !value)}>{editing ? 'Cancel' : 'Edit details'}</button> : null}
              </div>
              {editing ? (
                <form className="agform" onSubmit={(event) => { event.preventDefault(); if (requirement.trim().length < 10) { toast.error('The shipment details need at least a short description'); return; } saveMut.mutate(); }}>
                  <label><span className="lbl">Customer</span><input className="field" value={customer} onChange={(event) => setCustomer(event.target.value)} /></label>
                  <label><span className="lbl">Title</span><input className="field" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
                  <label className="full" style={{ gridColumn: '1 / -1' }}><span className="lbl">Shipment</span><textarea className="field qpaste" value={requirement} onChange={(event) => setRequirement(event.target.value)} /></label>
                  <label><span className="lbl">Email</span><input className="field" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
                  <label><span className="lbl">Deadline</span><input className="field" type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} /></label>
                  <label><span className="lbl">Priority</span>
                    <select className="field" value={priority} onChange={(event) => setPriority(event.target.value as 'low' | 'medium' | 'high')}>
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </label>
                  <label className="full" style={{ gridColumn: '1 / -1' }}><span className="lbl">Extra notes</span><textarea className="field" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
                  <div className="acts" style={{ gridColumn: '1 / -1' }}>
                    <button type="submit" className="btn pri" disabled={saveMut.isPending}>Save inquiry</button>
                    <button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div className="dgrid">
                  <div><div className="lbl">Customer</div><div>{customerName}</div></div>
                  <div><div className="lbl">Route</div><div className="lane">{route || '—'}</div></div>
                  <div><div className="lbl">Email</div><div className="mail">{enquiry?.client_email || '—'}</div></div>
                  <div><div className="lbl">Deadline</div><div>{enquiry?.deadline ? formatUkDate(enquiry.deadline) : '—'}</div></div>
                  <div className="full"><div className="lbl">Shipment</div><div className="qtext">{inquiry.requirement}</div></div>
                </div>
              )}
            </div>

            <div className="sec">
              <div className="sec-h"><h3>Updates</h3></div>
              <form className="noteform" onSubmit={(event) => { event.preventDefault(); if (update.trim()) updateMut.mutate(); }}>
                <input className="field" value={update} onChange={(event) => setUpdate(event.target.value)} placeholder={`Add a note on ${inquiry.enquiry_number}`} aria-label="Update" />
                <button type="submit" className="btn" disabled={updateMut.isPending || !update.trim()}>Add note</button>
              </form>
              <ul className="feed">
                {inquiry.updates.map((item) => (
                  <li key={item.id} className="fi">
                    <Avatar name={item.user_name} size="s" />
                    <div>
                      <div className="t"><b>{item.body}</b></div>
                      <div className="w">{item.user_name} · {formatUkDateTime(item.created_at)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>

    </>
  );
}

function SendRow({ send, canQuote, canManage, onChanged }: { send: AgentSend; canQuote: boolean; canManage: boolean; onChanged: () => void }) {
  const [quote, setQuote] = useState(send.notes || '');
  const [editing, setEditing] = useState(canQuote && !send.notes && send.quoted_price == null && !send.rate_screenshot_url);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [shot, setShot] = useState(permanentStorageUrl(send.rate_screenshot_url));
  useEffect(() => {
    setQuote(send.notes || '');
    setShot(permanentStorageUrl(send.rate_screenshot_url));
  }, [send.id, send.notes, send.rate_screenshot_url]);
  const rateMut = useMutation({
    mutationFn: () => saveOperationsRate(send.id, { notes: quote, currency: send.currency, screenshot_url: shot || send.rate_screenshot_url || null }),
    onSuccess: () => { toast.success('Quote saved'); setEditing(false); onChanged(); },
    onError: (error: Error) => toast.error(error.message),
  });
  const shotMut = useMutation({
    mutationFn: async () => {
      const files = await pickFiles({ accept: 'image/*' });
      const file = files[0];
      if (!file) return null;
      const uploaded = await uploadCrmFile('ops-rates', file);
      await saveOperationsRate(send.id, { notes: quote || send.notes || undefined, currency: send.currency, screenshot_url: uploaded.url });
      return uploaded.url;
    },
    onSuccess: (url) => {
      if (!url) return;
      setShot(url);
      toast.success('Rate screenshot uploaded');
      onChanged();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const bestMut = useMutation({
    mutationFn: async () => {
      if (!send.is_best && !quote.trim() && send.quoted_price == null && !shot && !send.rate_screenshot_url) {
        throw new Error('Paste the quote or upload a screenshot first');
      }
      if (!send.is_best && quote !== (send.notes || '') && quote.trim()) {
        await saveOperationsRate(send.id, { notes: quote, currency: send.currency, screenshot_url: shot || send.rate_screenshot_url || null });
      }
      return chooseOperationsBest(send.id);
    },
    onSuccess: () => {
      toast.success(send.is_best ? 'Removed from combined quote' : 'Added to combined quote');
      onChanged();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const removeMut = useMutation({
    mutationFn: () => deleteOperationsAgentSend(send.id),
    onSuccess: () => { toast.success('Agent removed from this inquiry'); setConfirmRemove(false); onChanged(); },
    onError: (error: Error) => toast.error(error.message),
  });
  return (
    <tr className={send.is_best ? 'isbest' : editing ? 'editing' : undefined}>
      <td className="agcell">
        <b>{send.agent_name}</b>
        {send.contact_name ? <div>{send.contact_name}</div> : null}
        {send.contact_email ? (
          <div className="email">
            <span className="mono">{send.contact_email}</span>
            <button type="button" className="btn sm ghost copy" aria-label={`Copy ${send.contact_email}`} onClick={() => navigator.clipboard.writeText(send.contact_email || '')}>
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>
        ) : null}
        {send.contact_phone ? <div className="email"><span className="mono">{send.contact_phone}</span></div> : null}
        {send.country || send.mode ? (
          <div className="hint">{[send.country, send.mode].filter(Boolean).join(' · ')}</div>
        ) : null}
      </td>
      <td className="qcell">
        {canQuote && editing ? (
          <>
            <textarea className="field qpaste" rows={5} value={quote} onChange={(event) => setQuote(event.target.value)} placeholder={`Paste the quote from ${send.agent_name}'s email here`} />
            <div className="hint">Paste the whole quote, not only a number</div>
          </>
        ) : send.notes ? (
          <div className="qtext">{send.notes}</div>
        ) : send.quoted_price != null ? (
          quoteText(send.notes, send.quoted_price, send.currency)
        ) : canQuote ? (
          <button type="button" className="btn sm pri" onClick={() => setEditing(true)}>Add quote</button>
        ) : (
          <span className="hint">—</span>
        )}
        {shot ? (
          <a href={shot} target="_blank" rel="noreferrer" onClick={(event) => { event.preventDefault(); openFilePreview({ url: shot, name: `Rate screenshot – ${send.agent_name}.png` }); }}>
            <img className="shot" src={shot} alt={`Rate screenshot from ${send.agent_name}`} />
          </a>
        ) : null}
        {canQuote ? (
          <button type="button" className="btn sm ghost" style={{ marginTop: 8 }} disabled={shotMut.isPending} onClick={() => shotMut.mutate()}>
            {shotMut.isPending ? 'Uploading…' : shot ? 'Replace screenshot' : 'Upload rate screenshot'}
          </button>
        ) : null}
      </td>
      <td>
        <div className="acts">
          {canQuote && editing ? (
            <button type="button" className="btn sm pri" disabled={rateMut.isPending || (!quote.trim() && !shot && !send.rate_screenshot_url)} onClick={() => rateMut.mutate()}>Save</button>
          ) : canQuote ? (
            <button type="button" className="btn sm ghost" onClick={() => setEditing(true)}>Edit</button>
          ) : send.is_best ? (
            <span className="pill ok">✓ In quote</span>
          ) : null}
          {canManage && (quote.trim() || send.notes || send.quoted_price != null || shot || send.rate_screenshot_url) ? (
            <button type="button" className={send.is_best ? 'btn sm ghost' : 'btn sm ok'} disabled={bestMut.isPending} onClick={() => bestMut.mutate()}>
              {bestMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} {send.is_best ? 'Remove from quote' : 'Add to combined quote'}
            </button>
          ) : null}
          {canManage ? (
            confirmRemove ? (
              <>
                <button type="button" className="btn sm" onClick={() => setConfirmRemove(false)}>Keep</button>
                <button type="button" className="btn sm delyes" disabled={removeMut.isPending} onClick={() => removeMut.mutate()}>Remove</button>
              </>
            ) : (
              <button type="button" className="btn sm ghost" onClick={() => setConfirmRemove(true)}>Remove</button>
            )
          ) : null}
        </div>
      </td>
    </tr>
  );
}
