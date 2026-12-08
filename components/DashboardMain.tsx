'use client';

import { Notifications } from '@/components/notifications';

export function DashboardMain({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="sticky top-0 z-40 flex shrink-0 items-center justify-end gap-3 border-b border-line bg-white/95 px-4 py-2.5 backdrop-blur md:px-8">
        <Notifications placement="header" />
      </header>
      <div className="crm-main min-h-0 flex-1 overflow-y-auto overscroll-y-contain scroll-smooth">
        <div className="mx-auto w-full max-w-[1440px] min-h-0 pb-2">{children}</div>
      </div>
    </main>
  );
}
