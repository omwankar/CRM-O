import { AgePill, AvatarStack } from '@/components/operations/bits';
import { formatRoute, hasFinalQuote, hasQuoteSent } from '@/components/operations/opsVisual';
import type { PipelineInquiry } from '@/lib/api/operations';

export function InquiryCard({ inquiry, active, onOpen, rank }: { inquiry: PipelineInquiry; active?: boolean; onOpen: () => void; rank?: number | null }) {
  const combined = inquiry.sends.filter((send) => send.is_best);
  const route = formatRoute(inquiry);
  const customer = inquiry.prospect_name || inquiry.title || 'No customer';
  const sub = [customer, route].filter(Boolean).join(' · ');
  const shownRank = rank ?? inquiry.priority_rank;
  return (
    <button type="button" className="card" aria-current={active || undefined} onClick={onOpen}>
      <span className="id">
        {shownRank ? <span className={`rank${shownRank === 1 ? ' first' : ''}`}>#{shownRank}</span> : null}
        {inquiry.enquiry_number}
      </span>
      <AgePill createdAt={inquiry.created_at} closed={inquiry.column === 'closed'} />
      <span className="sub">{sub}</span>
      <span className="foot">
        <AvatarStack names={inquiry.operators.map((operator) => operator.full_name)} />
        {inquiry.column === 'closed' ? (
          <span className="pill crit" title={inquiry.outcome || 'Closed'}>
            {(inquiry.outcome || 'Closed').split('\n')[0]}
          </span>
        ) : combined.length ? (
          <span className="price">
            ✓ {combined.map((send) => send.agent_name).join(', ')}
            {inquiry.column === 'revised' ? <span className="pill rev"> Revised</span> : hasQuoteSent(inquiry.client_price_notes) ? <span className="pill sent"> Quote sent</span> : hasFinalQuote(inquiry.client_price_notes) ? <span className="pill ok"> Final ready</span> : null}
          </span>
        ) : (
          <span className="hint mono">
            {inquiry.rates_sent ? `${inquiry.rates_received}/${inquiry.rates_sent} rates` : 'no agents yet'}
          </span>
        )}
      </span>
    </button>
  );
}
