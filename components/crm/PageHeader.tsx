import Link from 'next/link';
import { cn } from '@/lib/utils';

type PageHeaderProps = {
  group: string;
  title: string;
  intro?: string;
  link?: { href: string; label: string };
  actions?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
};

export function PageHeader({ group, title, intro, link, actions, badge, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-ink-muted">
          <span>{group}</span>
          {badge}
        </div>
        <h1 className="mt-1.5 font-display text-[34px] font-semibold leading-tight tracking-tight text-ink">{title}</h1>
        {intro ? <p className="mt-1.5 max-w-[760px] text-[15px] leading-snug text-ink-2">{intro}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {link ? (
          <Link href={link.href} className="text-[14px] font-medium text-brand hover:text-brand-hover">
            {link.label} →
          </Link>
        ) : null}
        {actions}
      </div>
    </header>
  );
}
