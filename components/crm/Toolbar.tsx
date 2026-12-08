'use client';

import { cn } from '@/lib/utils';

type ToolbarProps = {
  tabs?: string[];
  activeTab?: number | string;
  onTabChange?: (tab: number | string) => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  right?: React.ReactNode;
  className?: string;
};

export function Toolbar({
  tabs,
  activeTab = 0,
  onTabChange,
  search,
  onSearchChange,
  searchPlaceholder = 'Search',
  right,
  className,
}: ToolbarProps) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-2.5', className)}>
      {tabs?.length ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter">
          {tabs.map((tab, index) => {
            const value = typeof activeTab === 'string' ? tab : index;
            const pressed = activeTab === value || activeTab === index || activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                aria-pressed={pressed}
                onClick={() => onTabChange?.(typeof activeTab === 'string' ? tab : index)}
                className={cn(
                  'min-h-11 rounded-lg border px-3.5 text-[14px] font-medium',
                  pressed
                    ? 'border-ink bg-ink text-white'
                    : 'border-line-strong bg-white text-ink-2 hover:bg-ground',
                )}
              >
                {tab}
              </button>
            );
          })}
        </div>
      ) : (
        <span />
      )}
      <div className="flex flex-wrap items-center gap-2.5">
        {onSearchChange ? (
          <input
            className="min-h-11 w-[300px] max-w-full rounded-lg border border-line-strong bg-white px-3.5 text-[14px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            type="search"
            value={search || ''}
            placeholder={searchPlaceholder}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        ) : null}
        {right}
      </div>
    </div>
  );
}
