'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getFreightRates } from '@/lib/api/freightRates';
import { saveOperationsRate, type AgentSend } from '@/lib/api/operations';
import { fmtDate, money } from '@/components/freight-rates/freightHelpers';
import {
  matchFreightSuggestions,
  pickSendForSuggestion,
  type FreightSuggestion,
} from '@/components/operations/freightSuggest';

export function FreightRateSuggest({
  routeText,
  requirement,
  sends,
  canApply,
  onApplied,
}: {
  routeText: string;
  requirement?: string;
  sends: AgentSend[];
  canApply: boolean;
  onApplied: () => void;
}) {
  const [pickedSendId, setPickedSendId] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['freight-rates'],
    queryFn: getFreightRates,
    staleTime: 60_000,
  });

  const suggestions = useMemo(
    () =>
      matchFreightSuggestions({
        routeText,
        requirement,
        ocean: data?.ocean || [],
        air: data?.air || [],
        limit: 8,
      }),
    [routeText, requirement, data?.ocean, data?.air],
  );

  const applyMut = useMutation({
    mutationFn: async (suggestion: FreightSuggestion) => {
      const matched = pickSendForSuggestion(sends, suggestion.agent_name);
      const sendId = matched?.id || pickedSendId || (sends.length === 1 ? sends[0]?.id : '');
      if (!sendId) {
        throw new Error('Pick an agent on this inquiry first, then Apply');
      }
      const send = sends.find((item) => item.id === sendId);
      if (!send) throw new Error('That agent send is no longer on this inquiry');
      setPendingId(suggestion.id);
      await saveOperationsRate(send.id, {
        notes: suggestion.notes,
        quoted_price: suggestion.rate,
        currency: suggestion.currency,
        screenshot_url: send.rate_screenshot_url || null,
      });
      return send.agent_name;
    },
    onSuccess: (agentName) => {
      toast.success(`Applied register rate to ${agentName}`);
      setPendingId(null);
      onApplied();
    },
    onError: (error: Error) => {
      setPendingId(null);
      toast.error(error.message);
    },
  });

  const needsPick = (suggestion: FreightSuggestion) => !pickSendForSuggestion(sends, suggestion.agent_name);

  return (
    <div className="sec frsuggest">
      <div className="sec-h">
        <h3>Matching freight rates</h3>
        <Link className="hint" href="/dashboard/freight-rates">
          Open register ↗
        </Link>
      </div>
      {isLoading ? <p className="hint" style={{ margin: 0 }}>Loading register…</p> : null}
      {isError ? <p className="hint" style={{ margin: 0 }}>Could not load the freight register.</p> : null}
      {!isLoading && !isError && !suggestions.length ? (
        <p className="hint" style={{ margin: 0 }}>
          No matching active rates for this route. Add rates in Freight Rates, or paste a quote below.
        </p>
      ) : null}
      {suggestions.length ? (
        <>
          {sends.length > 1 ? (
            <label className="frsuggest-pick">
              <span className="lbl">Apply to agent when names differ</span>
              <select className="field" value={pickedSendId} onChange={(event) => setPickedSendId(event.target.value)}>
                <option value="">Choose agent send…</option>
                {sends.map((send) => (
                  <option key={send.id} value={send.id}>
                    {send.agent_name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <ul className="frsuggest-list">
            {suggestions.map((item) => {
              const matched = pickSendForSuggestion(sends, item.agent_name);
              const ready = Boolean(matched || pickedSendId || sends.length === 1);
              const targetId = matched?.id || pickedSendId || sends[0]?.id || '';
              return (
                <li key={item.id} className="frsuggest-row">
                  <div className="frsuggest-main">
                    <div className="frsuggest-top">
                      <b>{item.agent_name}</b>
                      <span className={`pill ${item.status === 'Active' ? 'ok' : item.status === 'Expiring' ? 'warn' : ''}`}>
                        {item.status}
                      </span>
                      <span className="hint">{item.kind === 'air' ? 'Air' : 'Ocean'}</span>
                    </div>
                    <div className="lane">{item.lane}</div>
                    <div className="hint">
                      {item.detail} · {item.currency} {money(item.rate)}
                      {item.valid_to ? ` · to ${fmtDate(item.valid_to)}` : ''}
                    </div>
                    {!matched && sends.length ? (
                      <div className="hint">No agent named {item.agent_name} on this inquiry{targetId ? '' : ' — pick one above'}.</div>
                    ) : null}
                  </div>
                  {canApply ? (
                    <button
                      type="button"
                      className="btn sm pri"
                      disabled={applyMut.isPending || !ready || !sends.length}
                      onClick={() => {
                        if (!sends.length) {
                          toast.error('Add an agent to this inquiry first');
                          return;
                        }
                        if (needsPick(item) && !pickedSendId && sends.length !== 1) {
                          toast.error('Choose which agent send should get this rate');
                          return;
                        }
                        applyMut.mutate(item);
                      }}
                    >
                      {pendingId === item.id && applyMut.isPending ? 'Applying…' : 'Apply'}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </div>
  );
}
