import Link from 'next/link';
import { StatusPill, type PillTone } from '@/components/crm/StatusPill';
import { cn } from '@/lib/utils';

export type KanbanCard = {
  title: string;
  subtitle?: string;
  value?: string;
  pill?: string;
  tone?: PillTone;
  href?: string;
};

export type KanbanColumn = {
  name: string;
  cards: KanbanCard[];
};

export function KanbanBoard({ columns, className }: { columns: KanbanColumn[]; className?: string }) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <div
        className="grid gap-3.5"
        style={{ gridTemplateColumns: `repeat(${Math.max(columns.length, 1)}, minmax(210px, 1fr))` }}
      >
        {columns.map((column) => (
          <section key={column.name} className="flex flex-col gap-2.5 rounded-xl bg-[#EDEFF3] p-3" aria-label={column.name}>
            <h2 className="px-1 text-[14px] font-semibold text-ink">
              {column.name} <span className="font-normal text-ink-muted">· {column.cards.length}</span>
            </h2>
            {column.cards.map((card, index) => {
              const body = (
                <>
                  <div className="text-[14px] font-semibold text-ink">{card.title}</div>
                  {card.subtitle ? <div className="text-[13px] text-ink-2">{card.subtitle}</div> : null}
                  {card.pill ? <StatusPill tone={card.tone} status={card.pill}>{card.pill}</StatusPill> : null}
                  {card.value ? (
                    <div className="border-t border-line-2 pt-2 text-[13px] font-semibold text-ink">{card.value}</div>
                  ) : null}
                </>
              );
              const cls = 'flex flex-col gap-1.5 rounded-[10px] border border-line bg-white p-3.5 text-ink no-underline hover:border-[#B9C3D6]';
              return card.href ? (
                <Link key={`${card.title}-${index}`} href={card.href} className={cls}>
                  {body}
                </Link>
              ) : (
                <div key={`${card.title}-${index}`} className={cls}>
                  {body}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
