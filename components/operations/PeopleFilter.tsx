import { Avatar } from '@/components/operations/bits';
import type { InquiryShelf } from '@/lib/api/operations';

export function PeopleFilter({
  people,
  personId,
  onPerson,
  meId,
  liveCount,
  allCount,
  sentCount,
  closedCount,
  revisedCount,
  shipmentCount,
  shelf,
  onShelf,
  onAddFromCrm,
}: {
  people: Array<{ user_id: string; full_name: string; open_count: number; rates_awaited: number }>;
  personId: string | null;
  onPerson: (id: string | null) => void;
  meId?: string;
  liveCount: number;
  allCount: number;
  sentCount: number;
  closedCount: number;
  revisedCount: number;
  shipmentCount: number;
  shelf: InquiryShelf;
  onShelf: (shelf: InquiryShelf) => void;
  onAddFromCrm?: () => void;
}) {
  return (
    <div className="strip">
      <button type="button" className="wk shelf live" aria-pressed={shelf === 'live'} onClick={() => onShelf('live')}>
        <span className="av" style={{ background: '#17663D', fontSize: 9 }}>Live</span>
        <div className="nm">Live inquiries</div>
        <div className="ct">
          <span className="big">{liveCount}</span>
          on the pipeline
        </div>
      </button>
      <button type="button" className="wk shelf all" aria-pressed={shelf === 'all'} onClick={() => onShelf('all')}>
        <span className="av" style={{ background: '#1E3F8C', fontSize: 9 }}>All</span>
        <div className="nm">All inquiries</div>
        <div className="ct">
          <span className="big">{allCount}</span>
          live, sent, revised, won &amp; closed
        </div>
      </button>
      {onAddFromCrm ? (
        <button type="button" className="wk" onClick={onAddFromCrm}>
          <span className="av" style={{ background: '#1E3F8C', fontSize: 16, lineHeight: 1 }}>+</span>
          <div className="nm">Add from CRM</div>
          <div className="ct">Bring in another login</div>
        </button>
      ) : null}
      {people.map((person) => (
        <button
          key={person.user_id}
          type="button"
          className="wk"
          aria-pressed={personId === person.user_id}
          onClick={() => {
            onPerson(personId === person.user_id ? null : person.user_id);
          }}
        >
          <Avatar name={person.full_name} />
          <div className="nm">
            {person.full_name}
            {meId && person.user_id === meId ? <span className="hint">(you)</span> : <span className="dot on" title="Login linked" />}
          </div>
          <div className="ct">
            <span className="big">{person.open_count}</span>
            working on · {person.rates_awaited} rate{person.rates_awaited === 1 ? '' : 's'} awaited
          </div>
        </button>
      ))}
      <button
        type="button"
        className="wk shelf revised"
        aria-pressed={shelf === 'revised'}
        onClick={() => onShelf(shelf === 'revised' ? 'live' : 'revised')}
      >
        <span className="av" style={{ background: '#8A5A00', fontSize: 9 }}>Rev</span>
        <div className="nm">Revised quotes</div>
        <div className="ct">
          <span className="big">{revisedCount}</span>
          add or send a revised quote
        </div>
      </button>
      <button
        type="button"
        className="wk shelf sent"
        aria-pressed={shelf === 'sent'}
        onClick={() => onShelf(shelf === 'sent' ? 'live' : 'sent')}
      >
        <span className="av" style={{ background: '#5E2A8C', fontSize: 10 }}>QS</span>
        <div className="nm">Quote sent</div>
        <div className="ct">
          <span className="big">{sentCount}</span>
          filed, not on the live board
        </div>
      </button>
      <button
        type="button"
        className="wk shelf ship"
        aria-pressed={shelf === 'shipments'}
        onClick={() => onShelf(shelf === 'shipments' ? 'live' : 'shipments')}
      >
        <span className="av" style={{ background: '#0F6E6E', fontSize: 9 }}>SHP</span>
        <div className="nm">Shipments</div>
        <div className="ct">
          <span className="big">{shipmentCount}</span>
          won, booking to delivery
        </div>
      </button>
      <button
        type="button"
        className="wk shelf closed"
        aria-pressed={shelf === 'closed'}
        onClick={() => onShelf(shelf === 'closed' ? 'live' : 'closed')}
      >
        <span className="av" style={{ background: '#B42318', fontSize: 10 }}>CL</span>
        <div className="nm">Closed</div>
        <div className="ct">
          <span className="big">{closedCount}</span>
          filed, not on the live board
        </div>
      </button>
    </div>
  );
}
