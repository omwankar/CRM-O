'use client';

import dynamic from 'next/dynamic';

/** Client-only sidebar — role-based items must not SSR or they hydrate-mismatch. */
export const DashboardSidebar = dynamic(
  () => import('@/components/sidebar').then((m) => ({ default: m.Sidebar })),
  {
    ssr: false,
    loading: () => (
      <aside
        className="hidden w-[270px] shrink-0 bg-side md:block"
        aria-hidden
      />
    ),
  },
);
