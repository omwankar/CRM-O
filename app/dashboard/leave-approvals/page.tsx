'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, Toolbar } from '@/components/crm';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MarkLeaveView } from '@/components/hr/MarkLeaveView';
import { decideLeave, getHrLeaves } from '@/lib/api/hr/leaves';
import { useCurrentUser } from '@/hooks/useCurrentUser';

const TABS = ['Approvals', 'Mark leave'] as const;

function LeaveApprovalsApprovals() {
  const qc = useQueryClient();
  const { isSuperAdmin } = useCurrentUser();

  const { data: teamPendingData, isLoading: teamPendingLoading } = useQuery({
    queryKey: ['hr-pending-leaves'],
    queryFn: () => getHrLeaves({ status: 'pending' }),
    enabled: isSuperAdmin,
  });

  const decideMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'approved' | 'rejected' }) =>
      decideLeave(id, status),
    onSuccess: () => {
      toast.success('Leave updated');
      qc.invalidateQueries({ queryKey: ['hr-pending-leaves'] });
      qc.invalidateQueries({ queryKey: ['my-leave-requests'] });
      qc.invalidateQueries({ queryKey: ['hr-team-attendance'] });
      qc.invalidateQueries({ queryKey: ['attendance-grid'] });
      qc.invalidateQueries({ queryKey: ['leave-balance'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const teamPending = teamPendingData?.data || [];

  if (!isSuperAdmin) {
    return (
      <Card className="p-5">
        <p className="text-sm text-muted-foreground">
          Leave approvals for managers and HR are shown here. Pending team requests from Leave tracker
          are consolidated on this tab for super admins.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-5 border-amber-500/30">
      <h2 className="text-lg font-semibold mb-3">Pending leave requests</h2>
      {teamPendingLoading ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : teamPending.length === 0 ? (
        <p className="text-sm text-muted-foreground">No pending leave requests.</p>
      ) : (
        <ul className="space-y-2">
          {teamPending.map((l) => (
            <li
              key={l.id}
              className="flex flex-wrap items-center justify-between gap-2 text-sm border rounded-lg p-3"
            >
              <div>
                <p className="font-medium">
                  {l.requester_name || 'Employee'} · {l.start_date} → {l.end_date}
                </p>
                <p className="text-xs text-muted-foreground capitalize">
                  {l.leave_type === 'lop' ? 'LOP' : l.leave_type || 'leave'}
                  {l.reason ? ` · ${l.reason}` : ''}
                </p>
              </div>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={decideMutation.isPending}
                  onClick={() => decideMutation.mutate({ id: l.id, status: 'approved' })}
                >
                  <Check className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={decideMutation.isPending}
                  onClick={() => decideMutation.mutate({ id: l.id, status: 'rejected' })}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function LeaveApprovalsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = tabParam === 'mark' ? 'Mark leave' : 'Approvals';

  const onTabChange = (tab: number | string) => {
    const label = String(tab);
    if (label === 'Mark leave') {
      router.push('/dashboard/leave-approvals?tab=mark');
    } else {
      router.push('/dashboard/leave-approvals');
    }
  };

  return (
    <div className="page-shell">
      <PageHeader
        group="People (HR)"
        title="Leave approvals"
        intro="Review pending leave and mark paid leave or LOP for staff."
      />
      <Toolbar tabs={[...TABS]} activeTab={activeTab} onTabChange={onTabChange} />
      {activeTab === 'Mark leave' ? <MarkLeaveView /> : <LeaveApprovalsApprovals />}
    </div>
  );
}

export default function LeaveApprovalsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <LeaveApprovalsPageInner />
    </Suspense>
  );
}