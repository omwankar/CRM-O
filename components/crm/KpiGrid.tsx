import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PillTone } from '@/components/crm/StatusPill';

export type KpiItem = {
  label: string;
  value: string | number;
  note?: string;
  tone?: PillTone;
  icon?: LucideIcon;
  href?: string;
};

const TONE_CARD: Record<PillTone, string> = {
  blue: 'border-[#C5D4F7] bg-gradient-to-br from-[#E8EEFC] to-white hover:border-[#8DB0F5]',
  amber: 'border-[#F2D39A] bg-gradient-to-br from-[#FDF1DC] to-white hover:border-[#E0B15A]',
  red: 'border-[#F0C4C0] bg-gradient-to-br from-[#FDECEA] to-white hover:border-[#E39A94]',
  green: 'border-[#B7E0C8] bg-gradient-to-br from-[#E3F4EA] to-white hover:border-[#7EC9A0]',
  teal: 'border-[#A9DED4] bg-gradient-to-br from-[#DDF3EF] to-white hover:border-[#6FC4B4]',
  gray: 'border-line bg-white hover:border-line-strong',
};

const TONE_VALUE: Record<PillTone, string> = {
  blue: 'text-[#1A44B8]',
  amber: 'text-[#7A4A00]',
  red: 'text-[#A8201A]',
  green: 'text-[#0B6B3F]',
  teal: 'text-[#0B5A50]',
  gray: 'text-ink',
};

const TONE_ICON: Record<PillTone, string> = {
  blue: 'bg-[#1D4ED8]/12 text-[#1A44B8]',
  amber: 'bg-[#DD6B20]/12 text-[#7A4A00]',
  red: 'bg-[#A8201A]/12 text-[#A8201A]',
  green: 'bg-[#0B6B3F]/12 text-[#0B6B3F]',
  teal: 'bg-[#0F6B5F]/12 text-[#0B5A50]',
  gray: 'bg-[#EEF0F3] text-ink-2',
};

function KpiCard({ item }: { item: KpiItem }) {
  const tone = item.tone || 'gray';
  const Icon = item.icon;
  const className = cn(
    'relative flex h-full flex-col gap-2 overflow-hidden rounded-xl border px-5 py-5 shadow-sm transition-all',
    TONE_CARD[tone],
    item.href && 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30',
  );

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="text-[15px] font-medium text-ink-2">{item.label}</div>
        {Icon ? (
          <span
            className={cn(
              'inline-flex size-10 shrink-0 items-center justify-center rounded-xl',
              TONE_ICON[tone],
            )}
          >
            <Icon className="size-5" strokeWidth={2.25} />
          </span>
        ) : null}
      </div>
      <div className={cn('font-display text-[34px] font-semibold leading-none tracking-tight', TONE_VALUE[tone])}>
        {item.value}
      </div>
      {item.note ? <div className="text-[14px] leading-snug text-ink-muted">{item.note}</div> : null}
      {item.href ? <div className="mt-1 text-[13px] font-semibold text-brand">Open →</div> : null}
    </>
  );

  if (item.href) {
    return (
      <Link href={item.href} className={className} aria-label={`${item.label}: ${item.value}`}>
        {content}
      </Link>
    );
  }

  return <div className={className}>{content}</div>;
}

export function KpiGrid({ items, className }: { items: KpiItem[]; className?: string }) {
  return (
    <section
      aria-label="Summary"
      className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4', className)}
    >
      {items.map((item) => (
        <KpiCard key={item.label} item={item} />
      ))}
    </section>
  );
}
