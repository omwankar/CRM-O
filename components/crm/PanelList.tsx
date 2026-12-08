import Link from 'next/link';
import { StatusPill, type PillTone } from '@/components/crm/StatusPill';
import { cn } from '@/lib/utils';

export type PanelItem = {
  title: string;
  detail?: string;
  pill?: string;
  tone?: PillTone;
  href?: string;
};

export type PanelSection = {
  title: string;
  items: PanelItem[];
  accent?: PillTone;
  href?: string;
};

const ACCENT_BAR: Record<PillTone, string> = {
  blue: 'bg-[#1D4ED8]',
  amber: 'bg-[#DD6B20]',
  red: 'bg-[#A8201A]',
  green: 'bg-[#0B6B3F]',
  teal: 'bg-[#0F6B5F]',
  gray: 'bg-[#9CA3AF]',
};

const ACCENT_SOFT: Record<PillTone, string> = {
  blue: 'bg-[#E8EEFC] text-[#1A44B8]',
  amber: 'bg-[#FDF1DC] text-[#7A4A00]',
  red: 'bg-[#FDECEA] text-[#A8201A]',
  green: 'bg-[#E3F4EA] text-[#0B6B3F]',
  teal: 'bg-[#DDF3EF] text-[#0B5A50]',
  gray: 'bg-[#EEF0F3] text-[#3A404C]',
};

function PanelRow({ item }: { item: PanelItem }) {
  const rowClass = cn(
    'flex items-start justify-between gap-3 border-t border-line-2 py-3 first:border-t-0 first:pt-0',
    item.href &&
      '-mx-2 rounded-lg px-2 transition-colors hover:bg-ground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/25',
  );

  const body = (
    <>
      <div className="min-w-0">
        <div className={cn('text-[15px] font-semibold text-ink', item.href && 'group-hover:text-brand')}>
          {item.title}
        </div>
        {item.detail ? <div className="mt-1 text-[14px] leading-snug text-ink-muted">{item.detail}</div> : null}
      </div>
      {item.pill ? (
        <StatusPill tone={item.tone} status={item.pill}>
          {item.pill}
        </StatusPill>
      ) : null}
    </>
  );

  if (item.href) {
    return (
      <Link href={item.href} className={cn(rowClass, 'group cursor-pointer')}>
        {body}
      </Link>
    );
  }

  return <div className={rowClass}>{body}</div>;
}

export function PanelList({ sections, className }: { sections: PanelSection[]; className?: string }) {
  return (
    <div className={cn('grid grid-cols-1 gap-4 lg:grid-cols-2', className)}>
      {sections.map((section) => {
        const accent = section.accent || 'gray';
        return (
          <section
            key={section.title}
            className="relative flex flex-col gap-4 overflow-hidden rounded-xl border border-line bg-white p-5 shadow-sm"
          >
            <div className={cn('absolute inset-x-0 top-0 h-1', ACCENT_BAR[accent])} />
            <div className="flex items-center justify-between gap-2 pt-1">
              {section.href ? (
                <Link
                  href={section.href}
                  className="text-[18px] font-semibold text-ink transition-colors hover:text-brand"
                >
                  {section.title} →
                </Link>
              ) : (
                <h2 className="text-[18px] font-semibold text-ink">{section.title}</h2>
              )}
              <span
                className={cn(
                  'inline-flex min-h-7 min-w-7 items-center justify-center rounded-full px-2 text-[13px] font-semibold',
                  ACCENT_SOFT[accent],
                )}
              >
                {section.items.length}
              </span>
            </div>
            <div>
              {section.items.map((item, index) => (
                <PanelRow key={`${item.title}-${index}`} item={item} />
              ))}
              {!section.items.length ? (
                <p className="py-2 text-[15px] text-ink-muted">Nothing here yet.</p>
              ) : null}
            </div>
          </section>
        );
      })}
    </div>
  );
}
