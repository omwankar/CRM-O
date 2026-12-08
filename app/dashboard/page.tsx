'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ClipboardList, FileWarning, Inbox, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getDashboardStats } from '@/lib/api/dashboard';
import { getPunchStats } from '@/lib/api/clock';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { AnnouncementsWidget } from '@/components/announcements/AnnouncementsWidget';
import { HomeCalendar } from '@/components/dashboard/HomeCalendar';
import { PageHeader, KpiGrid, PanelList, StatusPill } from '@/components/crm';
import { ENQUIRY_STAGE_LABELS, ENQUIRY_STAGES_ORDER, type EnquiryStage } from '@/types/enquiries';
import { formatUkDate } from '@/lib/date';

function relativeTime(iso?: string) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs)) return '';
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} h ago`;
  return formatUkDate(iso);
}

function taskTone(due?: string | null, status?: string) {
  if (!due) return 'gray' as const;
  const day = new Date(due);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  day.setHours(0, 0, 0, 0);
  if (day.getTime() < today.getTime()) return 'red' as const;
  if (day.getTime() === today.getTime()) return 'amber' as const;
  return String(status || '').toLowerCase().includes('progress') ? 'blue' as const : 'gray' as const;
}

function taskPill(due?: string | null) {
  if (!due) return 'Open';
  const day = new Date(due);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  day.setHours(0, 0, 0, 0);
  if (day.getTime() < today.getTime()) return 'Overdue';
  if (day.getTime() === today.getTime()) return 'Due today';
  return 'Upcoming';
}

export default function DashboardPage() {
  const { role } = useCurrentUser();
  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: getDashboardStats,
    staleTime: 60 * 1000,
  });
  const { data: punchStats } = useQuery({
    queryKey: ['punchStats'],
    queryFn: getPunchStats,
    enabled: role === 'super_admin' || role === 'manager',
  });

  const overview = (dashboardData as any)?.overview || {};
  const crm = (dashboardData as any)?.crm || { enquiriesByStage: {} };
  const myTasks = dashboardData?.myTasks || [];
  const alertItems = (dashboardData as any)?.alertItems || [];
  const onLeaveToday = dashboardData?.onLeaveToday || [];

  const kpis = useMemo(
    () => [
      {
        label: 'Open enquiries',
        value: isLoading ? '—' : String(overview.openEnquiries ?? crm.enquiries?.total ?? 0),
        note: `${overview.enquiriesNewToday ?? 0} new today`,
        tone: 'blue' as const,
        icon: Inbox,
        href: '/dashboard/enquiries',
      },
      {
        label: 'Quotes awaiting reply',
        value: isLoading ? '—' : String(overview.quotesAwaiting ?? dashboardData?.stats?.quotations ?? 0),
        note: `${overview.quotesExpiringThisWeek ?? 0} expire this week`,
        tone: 'amber' as const,
        icon: ClipboardList,
        href: '/dashboard/quotations',
      },
      {
        label: 'Jobs in transit',
        value: isLoading ? '—' : String(overview.jobsInTransit ?? 0),
        note: `${overview.jobExceptions ?? 0} exceptions`,
        tone: 'teal' as const,
        icon: Truck,
        href: '/dashboard/jobs',
      },
      {
        label: 'Overdue invoices',
        value: isLoading ? '—' : String(overview.overdueInvoicesAmountLabel ?? '£0'),
        note: `${overview.overdueInvoicesCount ?? 0} invoices`,
        tone: 'red' as const,
        icon: FileWarning,
        href: '/dashboard/invoices',
      },
    ],
    [overview, crm, dashboardData, isLoading],
  );

  const taskItems = myTasks.slice(0, 4).map((task: any) => ({
    title: task.title || 'Task',
    detail: [task.assignee_name, task.due_date ? `due ${formatUkDate(task.due_date)}` : null].filter(Boolean).join(' · '),
    pill: taskPill(task.due_date),
    tone: taskTone(task.due_date, task.status),
    href: task.id ? `/dashboard/tasks/${task.id}` : '/dashboard/tasks',
  }));

  const alertPanelItems = alertItems.slice(0, 4).map((alert: any) => ({
    title: alert.title,
    detail: [alert.detail, relativeTime(alert.created_at)].filter(Boolean).join(' · '),
    pill: alert.module || 'Operations',
    tone: String(alert.severity || '').toLowerCase().includes('crit') || String(alert.severity || '').toLowerCase().includes('high')
      ? ('red' as const)
      : ('amber' as const),
    href: '/dashboard/alerts',
  }));

  const stageTone = (stage: string) => {
    const label = String(stage).toLowerCase();
    if (label.includes('new')) return 'blue' as const;
    if (label.includes('review') || label.includes('follow')) return 'amber' as const;
    if (label.includes('prepar')) return 'teal' as const;
    return 'gray' as const;
  };

  const stageRows = ENQUIRY_STAGES_ORDER
    .filter((stage) => (crm.enquiriesByStage || {})[stage])
    .slice(0, 4)
    .map((stage) => ({
      title: ENQUIRY_STAGE_LABELS[stage as EnquiryStage] || stage,
      detail: `${(crm.enquiriesByStage || {})[stage] || 0} enquiries`,
      pill: String((crm.enquiriesByStage || {})[stage] || 0),
      tone: stageTone(stage),
      href: `/dashboard/enquiries?stage=${encodeURIComponent(stage)}`,
    }));

  const present = overview.present ?? punchStats?.present ?? 0;
  const activeStaff = overview.activeStaff ?? punchStats?.total ?? 0;
  const whoItems = [
    {
      title: 'Present',
      detail: activeStaff ? `${present} of ${activeStaff}` : `${present} clocked in`,
      pill: 'In',
      tone: 'green' as const,
      href: '/dashboard/hr/attendance',
    },
    {
      title: 'On leave',
      detail: String(overview.onLeaveCount ?? onLeaveToday.length),
      pill: 'Leave',
      tone: 'amber' as const,
      href: '/dashboard/hr/leaves',
    },
    {
      title: 'Not clocked in',
      detail: String(Math.max(0, (activeStaff || 0) - present - (overview.onLeaveCount ?? onLeaveToday.length))),
      pill: punchStats?.pending ? 'Check' : 'Away',
      tone: 'amber' as const,
      href: punchStats?.pending ? '/dashboard/punch-requests' : '/dashboard/clock',
    },
  ];

  return (
    <div className="page-shell">
      <PageHeader
        group="My workspace"
        title="Dashboard"
        link={{ href: '/dashboard/workflows', label: 'Department workflows' }}
        actions={
          <Button asChild>
            <Link href="/dashboard/enquiries/new">+ New enquiry</Link>
          </Button>
        }
      />

      <KpiGrid items={kpis} />

      <PanelList
        sections={[
          {
            title: 'My tasks today',
            accent: 'blue',
            href: '/dashboard/tasks',
            items: taskItems.length
              ? taskItems
              : [{ title: 'No open tasks', detail: 'You are clear for now', tone: 'green', pill: 'Clear', href: '/dashboard/tasks' }],
          },
          {
            title: 'Alerts',
            accent: 'amber',
            href: '/dashboard/alerts',
            items: alertPanelItems.length
              ? alertPanelItems
              : [{ title: 'No open alerts', detail: 'New alerts will show here', tone: 'green', pill: 'Quiet', href: '/dashboard/alerts' }],
          },
          {
            title: 'Pipeline by stage',
            accent: 'teal',
            href: '/dashboard/enquiries',
            items: stageRows.length
              ? stageRows
              : [{ title: 'No enquiries yet', detail: 'Create an enquiry to start the pipeline', href: '/dashboard/enquiries/new' }],
          },
          {
            title: 'Who is in today',
            accent: 'green',
            href: '/dashboard/hr/attendance',
            items: whoItems,
          },
        ]}
      />

      {role === 'super_admin' && punchStats && punchStats.pending > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F2B544] bg-gradient-to-r from-[#FDF1DC] to-white px-5 py-4 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#DD6B20]/15 text-[#7A4A00]">
              <AlertTriangle className="size-5" />
            </span>
            <div>
              <div className="text-[16px] font-semibold text-ink">{punchStats.pending} punch requests need review</div>
              <div className="mt-0.5 text-[14px] text-ink-muted">Employees waiting for approval</div>
            </div>
          </div>
          <Button variant="secondary" asChild>
            <Link href="/dashboard/punch-requests">Review</Link>
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="relative overflow-hidden rounded-xl border border-[#C5D4F7] bg-gradient-to-br from-[#E8EEFC]/70 to-white p-5 shadow-sm">
          <div className="absolute inset-x-0 top-0 h-1 bg-[#1D4ED8]" />
          <div className="mb-4 flex items-center justify-between gap-2 pt-1">
            <Link href="/dashboard/announcements" className="text-[18px] font-semibold text-ink hover:text-brand">
              Announcements →
            </Link>
            <StatusPill tone="blue">Pinned</StatusPill>
          </div>
          <AnnouncementsWidget />
        </section>
        <section className="relative overflow-hidden rounded-xl border border-[#A9DED4] bg-gradient-to-br from-[#DDF3EF]/70 to-white p-5 shadow-sm">
          <div className="absolute inset-x-0 top-0 h-1 bg-[#0F6B5F]" />
          <Link href="/dashboard/calendar" className="mb-4 inline-block pt-1 text-[18px] font-semibold text-ink hover:text-brand">
            Calendar →
          </Link>
          <HomeCalendar />
        </section>
      </div>
    </div>
  );
}
