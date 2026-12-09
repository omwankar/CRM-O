'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { LogOut, Menu, X, User } from 'lucide-react';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useQuery } from '@tanstack/react-query';
import { getPunchStats } from '@/lib/api/clock';
type MenuItem = {
  label: string;
  href: string;
  badge?: number;
  newTab?: boolean;
  highlightLabels?: string[];
};

type MenuSection = {
  id: string;
  label: string;
  items: MenuItem[];
};

function getMenuSections(role?: string, pendingCount?: number, showPipeline?: boolean): MenuSection[] {
  const isSuperAdmin = role === 'super_admin';
  const canAccessHr = role === 'manager' || role === 'super_admin' || role === 'admin';
  const canFinanceCredit = role === 'manager' || role === 'super_admin' || role === 'admin';

  const sections: MenuSection[] = [
    {
      id: 'workspace',
      label: 'My workspace',
      items: [
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Tasks', href: '/dashboard/tasks' },
        { label: 'Calendar', href: '/dashboard/calendar' },
        { label: 'Alerts & notifications', href: '/dashboard/alerts' },
        { label: 'Announcements', href: '/dashboard/announcements' },
      ],
    },
    {
      id: 'time',
      label: 'My time',
      items: [
        { label: 'Clock in/out', href: '/dashboard/clock' },
        { label: 'Timesheet', href: '/dashboard/timesheet' },
        { label: 'My leave', href: '/dashboard/leave-tracker' },
        ...(isSuperAdmin
          ? [{ label: 'Punch requests', href: '/dashboard/punch-requests', badge: pendingCount }]
          : []),
      ],
    },
    {
      id: 'sales',
      label: 'Sales',
      items: [
        { label: 'Enquiries', href: '/dashboard/enquiries' },
        { label: 'Opportunities', href: '/dashboard/opportunities' },
        { label: 'Quotations', href: '/dashboard/quotations' },
        { label: 'Activities', href: '/dashboard/activities' },
        { label: 'Companies', href: '/dashboard/companies' },
        { label: 'Contacts', href: '/dashboard/contacts' },
      ],
    },
    {
      id: 'ops',
      label: 'Operations',
      items: [
        ...(showPipeline ? [{ label: 'Pipeline', href: '/operations', newTab: true }] : []),
        { label: 'Freight Rates', href: '/dashboard/freight-rates' },
        { label: 'Jobs / Shipments', href: '/dashboard/jobs' },
        { label: 'Projects', href: '/dashboard/projects' },
        { label: 'Vendors', href: '/dashboard/vendors' },
        { label: 'Partners', href: '/dashboard/partnerships' },
      ],
    },
    {
      id: 'finance',
      label: 'Finance',
      items: [
        { label: 'Invoices', href: '/dashboard/invoices' },
        ...(canFinanceCredit ? [{ label: 'Credit status', href: '/dashboard/finance/credit-status' }] : []),
      ],
    },
  ];

  if (canAccessHr) {
    sections.push({
      id: 'people',
      label: 'People (HR)',
      items: [
        { label: 'Employees', href: '/dashboard/hr/employees' },
        { label: 'Attendance', href: '/dashboard/hr/attendance' },
        { label: 'Leave approvals', href: '/dashboard/leave-approvals' },
        { label: 'Holidays', href: '/dashboard/hr/holidays' },
        { label: 'Appreciation', href: '/dashboard/hr/appreciations' },
      ],
    });
  }

  sections.push(
    {
      id: 'compliance',
      label: 'Compliance',
      items: [
        { label: 'Certifications', href: '/dashboard/certifications' },
        { label: 'Insurance', href: '/dashboard/insurance' },
        { label: 'Memberships', href: '/dashboard/memberships' },
        { label: 'Documents', href: '/dashboard/documents' },
      ],
    },
    {
      id: 'insights',
      label: 'Insights',
      items: [{ label: 'Reports', href: '/dashboard/reports' }],
    },
    {
      id: 'resources',
      label: 'Resources',
      items: [
        { label: 'Knowledge base', href: '/dashboard/knowledge' },
        { label: 'Event manager', href: '/dashboard/events' },
        { label: 'Department workflows', href: '/dashboard/workflows' },
      ],
    },
    {
      id: 'admin',
      label: 'Admin',
      items: [
        ...(isSuperAdmin ? [{ label: 'Users', href: '/dashboard/users' }] : []),
        { label: 'Settings', href: '/dashboard/settings' },
      ],
    },
  );

  return sections.filter((section) => section.items.length > 0);
}

function isItemActive(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard';
  if (href === '/operations') return false;
  if (href.startsWith('/dashboard/tasks')) {
    return pathname === '/dashboard/tasks' || pathname.startsWith('/dashboard/tasks/');
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

const OPEN_KEY = 'crm.sidebar.openGroups';

export function Sidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuReady, setMenuReady] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const { role, profile, isLoading, inOperations } = useCurrentUser();

  const workflowHighlight = useMemo(() => {
    if (!pathname.startsWith('/dashboard/workflows')) return new Set<string>();
    const dept = searchParams?.get('dept') || 'sales';
    const map: Record<string, string[]> = {
      sales: ['Enquiries', 'Companies', 'Contacts', 'Credit status', 'Activities', 'Tasks', 'Vendors', 'Quotations', 'Opportunities', 'Documents', 'Reports'],
      ops: ['Pipeline', 'Freight Rates', 'Jobs / Shipments', 'Vendors', 'Partners', 'Insurance', 'Alerts & notifications', 'Documents'],
      finance: ['Credit status', 'Invoices', 'Activities', 'Vendors'],
      hr: ['Employees', 'Documents', 'Users', 'Clock in/out', 'Timesheet', 'Punch requests', 'My leave', 'Leave approvals', 'Holidays', 'Attendance', 'Reports', 'Appreciation'],
      compliance: ['Certifications', 'Memberships', 'Insurance', 'Alerts & notifications', 'Documents', 'Users', 'Settings', 'Knowledge base', 'Announcements'],
    };
    return new Set(map[dept] || map.sales);
  }, [pathname, searchParams]);

  useEffect(() => {
    setMenuReady(true);
    try {
      const raw = localStorage.getItem(OPEN_KEY);
      if (raw) setOpenGroups(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  const { data: punchStats } = useQuery({
    queryKey: ['punchStatsSidebar'],
    queryFn: getPunchStats,
    enabled: menuReady && role === 'super_admin',
    refetchInterval: 60000,
  });

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const pendingCount = punchStats?.pending || 0;
  const menuSections = getMenuSections(
    menuReady && !isLoading ? role : undefined,
    pendingCount,
    menuReady && !isLoading && (role === 'super_admin' || inOperations),
  );

  useEffect(() => {
    const activeSection = menuSections.find((section) =>
      section.items.some((item) => isItemActive(pathname, item.href) || workflowHighlight.has(item.label)),
    );
    if (!activeSection) return;
    setOpenGroups((prev) => {
      if (prev[activeSection.id]) return prev;
      const next = { ...prev, [activeSection.id]: true };
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, [pathname, menuSections, workflowHighlight]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const handleLogout = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok) throw new Error('Logout failed');
    } catch {
      const { signOut } = await import('@/lib/auth');
      await signOut();
    } finally {
      try {
        sessionStorage.removeItem('crm.currentProfile');
      } catch {
        /* ignore */
      }
      router.replace('/auth/login');
      router.refresh();
    }
  };

  const roleLabel = profile?.role ? String(profile.role).replace(/_/g, ' ') : '';

  const nav = (
    <>
      <div className="flex items-center gap-2.5 px-3 pb-1">
        <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-brand">
          <img
            src="/cropped-clarusto-logitics-e1756811318321-85x85 .png"
            alt="Clarusto"
            className="h-full w-full object-contain bg-white"
          />
        </div>
        <span className="font-display text-[17px] font-semibold text-white">Clarusto CRM</span>
      </div>
      <div className="px-3 pb-2.5 text-[13px] text-[#B7BDC8]">
        {isLoading ? 'Loading…' : profile?.full_name || 'Signed in'}
        {roleLabel ? ` · ${roleLabel}` : ''}
      </div>

      <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-1 pb-3">
        {menuSections.map((section) => {
          const hasActive = section.items.some((item) => isItemActive(pathname, item.href));
          const hasHighlight = section.items.some((item) => workflowHighlight.has(item.label));
          const open = openGroups[section.id] ?? (hasActive || hasHighlight);
          return (
            <div key={section.id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-[13px] font-semibold text-[#E5E7EB] hover:bg-side-hover"
                aria-expanded={open}
                onClick={() => toggleGroup(section.id)}
              >
                <span>{section.label}</span>
                <span className="font-normal text-side-label" aria-hidden>
                  {open ? '▾' : '▸'}
                </span>
              </button>
              {open ? (
                <ul className="space-y-0.5 pb-1">
                  {section.items.map((item) => {
                    const active = isItemActive(pathname, item.href);
                    const highlight = workflowHighlight.has(item.label);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          target={item.newTab ? '_blank' : undefined}
                          rel={item.newTab ? 'noopener noreferrer' : undefined}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            'flex min-h-10 items-center justify-between gap-2 rounded-lg py-0 pl-[22px] pr-3 text-[14px] text-side-text no-underline hover:bg-side-hover hover:text-white',
                            active && 'bg-side-on font-medium text-white',
                            highlight && !active && 'text-white outline outline-2 outline-offset-[-2px] outline-[#93AEF0]',
                          )}
                        >
                          <span className="truncate">{item.label}</span>
                          {item.badge != null && item.badge > 0 ? (
                            <span className="rounded-full bg-[#FDF1DC] px-1.5 py-0.5 text-[11px] font-semibold text-[#7A4A00]">
                              {item.badge}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}
      </nav>

      <div className="mt-auto space-y-2 border-t border-white/10 px-2 pt-3">
        <div className="flex items-center gap-2 px-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-side-hover text-[12px] font-medium text-white">
            {profile?.full_name ? (
              profile.full_name
                .split(' ')
                .map((n: string) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2)
            ) : (
              <User className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-white">
              {isLoading ? 'Loading…' : profile?.full_name || profile?.email || 'User'}
            </p>
            <p className="truncate text-[11px] text-side-label">{roleLabel || profile?.email || ''}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-[14px] text-side-text hover:bg-side-hover hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </>
  );

  return (
    <>
      <div className="flex items-center justify-between gap-2.5 bg-side px-4 py-2.5 md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-brand">
            <img
              src="/cropped-clarusto-logitics-e1756811318321-85x85 .png"
              alt="Clarusto"
              className="h-full w-full object-contain bg-white"
            />
          </div>
          <span className="font-display text-[17px] font-semibold text-white">Clarusto CRM</span>
        </div>
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/25 px-3.5 text-[14px] font-medium text-white"
          aria-expanded={mobileOpen}
          aria-controls="crm-side"
          onClick={() => setMobileOpen((value) => !value)}
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          Menu
        </button>
      </div>

      <aside
        id="crm-side"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[270px] flex-col gap-0.5 overflow-hidden bg-side px-3 pb-6 pt-5 text-side-text md:static md:flex',
          mobileOpen ? 'flex' : 'hidden md:flex',
        )}
      >
        {nav}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-30 bg-black/45 md:hidden" onClick={() => setMobileOpen(false)} />
      ) : null}
    </>
  );
}
