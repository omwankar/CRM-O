'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Bell, X } from 'lucide-react';
import { AlertsCenter, useAlertsBadgeCount, type AlertsTab } from '@/components/alerts/AlertsCenter';
import { cn } from '@/lib/utils';

type NotificationsProps = {
  placement?: 'header' | 'sidebar';
};

export function Notifications({ placement = 'header' }: NotificationsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<AlertsTab>('notifications');
  const panelRef = useRef<HTMLDivElement>(null);
  const badgeCount = useAlertsBadgeCount();

  useEffect(() => {
    if (!isOpen) return;
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const isHeader = placement === 'header';

  return (
    <div className="relative" ref={panelRef}>
      <Button
        variant={isHeader ? 'outline' : 'ghost'}
        size="sm"
        onClick={() => setIsOpen((o) => !o)}
        className={cn(
          'relative',
          isHeader && 'h-10 min-w-10 gap-2 border-line-strong bg-white px-3 text-ink hover:bg-ground',
        )}
        aria-label="Alerts and notifications"
        aria-expanded={isOpen}
      >
        <Bell className={cn(isHeader ? 'size-5' : 'size-4')} />
        {isHeader ? <span className="hidden text-[14px] font-medium sm:inline">Alerts</span> : null}
        {badgeCount > 0 && (
          <span
            className={cn(
              'absolute flex items-center justify-center rounded-full bg-[#A8201A] font-semibold text-white',
              isHeader
                ? '-right-1.5 -top-1.5 min-h-5 min-w-5 px-1.5 text-[11px]'
                : '-right-1 -top-1 min-h-4 min-w-4 px-1 text-[10px]',
            )}
          >
            {badgeCount > 99 ? '99+' : badgeCount}
          </span>
        )}
      </Button>

      {isOpen && (
        <Card
          className={cn(
            'absolute z-50 flex max-h-[75vh] w-[min(26rem,calc(100vw-1.5rem))] flex-col overflow-hidden shadow-xl',
            isHeader ? 'right-0 top-12' : 'right-0 top-10',
          )}
        >
          <div className="flex items-center justify-between border-b border-border p-3">
            <h3 className="text-[15px] font-semibold text-ink">Alerts & Notifications</h3>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" className="h-7 text-xs" asChild>
                <Link href="/dashboard/alerts" onClick={() => setIsOpen(false)}>
                  Open full page
                </Link>
              </Button>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setIsOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>
          </div>

          <AlertsCenter
            tab={tab}
            onTabChange={setTab}
            compact
            onItemClick={() => setIsOpen(false)}
          />
        </Card>
      )}
    </div>
  );
}
