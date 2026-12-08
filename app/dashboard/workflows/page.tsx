'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { PageHeader, PanelList, StatusPill, Toolbar } from '@/components/crm';
import { cn } from '@/lib/utils';

type Step = { title: string; detail: string; where: string[]; done: string };
type Dept = {
  id: string;
  label: string;
  title: string;
  next?: string;
  nextLabel?: string;
  handoff: string;
  steps: Step[];
};

const DEPTS: Dept[] = [
  {
    id: 'sales',
    label: 'Sales',
    title: 'Sales: enquiry to won',
    next: 'ops',
    nextLabel: 'Operations',
    handoff: 'When an opportunity is marked Won, a job is created in the operations Pipeline.',
    steps: [
      { title: 'Log the enquiry', detail: 'Source, lane, mode, volume and commodity.', where: ['Enquiries'], done: 'Owner assigned, customer acknowledged within 1 hour' },
      { title: 'Qualify it', detail: 'Check fit and decision-maker, create the company and contact, request a credit check.', where: ['Companies', 'Contacts', 'Credit status'], done: 'Converted to an opportunity' },
      { title: 'Gather requirements', detail: 'Calls, meetings and site visits.', where: ['Activities', 'Tasks'], done: 'Requirements complete' },
      { title: 'Cost and quote', detail: 'Get vendor rates, add margin, get approval if the margin is under your minimum.', where: ['Vendors', 'Quotations'], done: 'Quote sent, with an expiry date' },
      { title: 'Follow up and negotiate', detail: 'Save each revision as a new quote version.', where: ['Activities', 'Quotations'], done: 'Customer says yes or no' },
      { title: 'Close', detail: 'Mark Won, or Lost with a reason. For a win, upload the signed rate agreement and hand over to operations.', where: ['Opportunities', 'Documents'], done: 'Job appears in the operations Pipeline' },
      { title: 'Weekly review', detail: 'Win rate, loss reasons, quote turnaround.', where: ['Reports'], done: 'Reviewed' },
    ],
  },
  {
    id: 'ops',
    label: 'Operations',
    title: 'Operations: booking to delivery',
    next: 'finance',
    nextLabel: 'Finance',
    handoff: 'When the POD is uploaded and the job is closed, it moves to Finance as ready to invoice.',
    steps: [
      { title: 'Pick up the handover', detail: 'New won accounts land in the New column of the Pipeline.', where: ['Pipeline'], done: 'Accepted by an ops owner' },
      { title: 'Create the job', detail: 'Linked to the company and the agreed rates.', where: ['Jobs / Shipments'], done: 'Job number issued' },
      { title: 'Assign vendors', detail: 'Carrier, agent or customs broker, after checking their insurance is still valid.', where: ['Vendors', 'Partners', 'Insurance'], done: 'Vendor confirmed' },
      { title: 'Collect and track', detail: 'Update milestones as the shipment moves.', where: ['Jobs / Shipments'], done: 'Customer can see live status' },
      { title: 'Handle exceptions', detail: 'Log any delay, damage or claim on the job and tell the customer.', where: ['Jobs / Shipments', 'Alerts & notifications'], done: 'Exception resolved' },
      { title: 'Deliver and upload POD', detail: 'Attach the proof of delivery to the job.', where: ['Jobs / Shipments', 'Documents'], done: 'POD attached' },
      { title: 'Close the job', detail: 'Confirm vendor costs and extra charges, then set the status to Ready to invoice.', where: ['Jobs / Shipments'], done: 'Moves to Finance' },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    title: 'Finance: invoice to cash',
    next: 'ops',
    nextLabel: 'Operations',
    handoff: 'Accounts 30 days overdue go on credit hold, which blocks new bookings in Operations.',
    steps: [
      { title: 'Set credit terms', detail: 'Credit limit and payment terms, during sales step 2.', where: ['Credit status'], done: 'Approved or declined' },
      { title: 'Draft invoices', detail: 'From jobs marked Ready to invoice.', where: ['Invoices'], done: 'Draft created' },
      { title: 'Check', detail: 'Rates against the quote, extra charges approved, POD attached.', where: ['Invoices'], done: 'Checked' },
      { title: 'Issue the invoice', detail: 'Send it with the due date.', where: ['Invoices'], done: 'Sent, due date set' },
      { title: 'Chase payment', detail: 'Reminder 3 days before the due date, then 7, 15 and 30 days after.', where: ['Invoices', 'Activities'], done: 'Paid or escalated' },
      { title: 'Record the payment', detail: 'Match it to the invoice.', where: ['Invoices'], done: 'Invoice marked paid' },
      { title: 'Credit control', detail: 'Hold accounts at 30 days overdue, which blocks new jobs.', where: ['Credit status'], done: 'Hold applied or released' },
      { title: 'Close', detail: 'Pay vendor bills, lock the job profit, do the month-end close.', where: ['Invoices'], done: 'Job closed' },
    ],
  },
  {
    id: 'hr',
    label: 'HR',
    title: 'HR: joining to leaving',
    handoff: 'New starters need a login: step 2 is done by an admin in Users.',
    steps: [
      { title: 'Onboard', detail: 'Create the employee profile, contract and documents.', where: ['Employees', 'Documents'], done: 'Profile complete' },
      { title: 'Create login', detail: 'Role-based access.', where: ['Users'], done: 'Employee can log in' },
      { title: 'Daily attendance', detail: 'Clock in and out, fill in the timesheet.', where: ['Clock in/out', 'Timesheet'], done: 'Day recorded' },
      { title: 'Fix missed punches', detail: 'Employee raises a request, manager approves.', where: ['Punch requests'], done: 'Corrected' },
      { title: 'Leave', detail: 'Employee requests it, manager approves, holidays show on the calendar.', where: ['My leave', 'Leave approvals', 'Holidays'], done: 'Approved and visible' },
      { title: 'Monthly close', detail: 'Review attendance and export it for payroll.', where: ['Attendance', 'Reports'], done: 'Payroll file sent' },
      { title: 'Recognition', detail: 'Thank people publicly.', where: ['Appreciation'], done: 'Posted' },
      { title: 'Exit', detail: 'Final attendance, collect documents, deactivate the login.', where: ['Employees', 'Users'], done: 'Access removed' },
    ],
  },
  {
    id: 'compliance',
    label: 'Compliance',
    title: 'Compliance and admin: register to renew',
    next: 'ops',
    nextLabel: 'Operations',
    handoff: 'Operations checks vendor insurance here before assigning a job.',
    steps: [
      { title: 'Register', detail: 'Each certification, membership and insurance policy with its expiry date.', where: ['Certifications', 'Memberships', 'Insurance'], done: 'Saved, with a document attached' },
      { title: 'Set expiry alerts', detail: '60, 30 and 7 days before each expiry.', where: ['Alerts & notifications'], done: 'Alerts set' },
      { title: 'Renew', detail: 'Upload the new document and update the expiry date.', where: ['Certifications', 'Insurance', 'Documents'], done: 'Valid again' },
      { title: 'Access review', detail: 'Every quarter: remove leavers, check roles.', where: ['Users', 'Settings'], done: 'Reviewed' },
      { title: 'Publish SOPs', detail: 'Write these processes up and announce changes.', where: ['Knowledge base', 'Announcements'], done: 'Published' },
    ],
  },
];

function WorkflowsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deptId = searchParams.get('dept') || 'sales';
  const [step, setStep] = useState(0);
  const dept = useMemo(() => DEPTS.find((item) => item.id === deptId) || DEPTS[0], [deptId]);
  const currentStep = Math.min(step, dept.steps.length - 1);

  const setDept = (id: string) => {
    setStep(0);
    router.replace(`/dashboard/workflows?dept=${id}`);
  };

  return (
    <div className="page-shell">
      <PageHeader
        group="Resources"
        title="Department workflows"
        intro="Pick a department, then a step. The menu pages it happens on are highlighted in the sidebar."
        actions={
          <Button variant="secondary" onClick={() => window.print()}>
            Print
          </Button>
        }
      />

      <Toolbar
        tabs={DEPTS.map((item) => item.label)}
        activeTab={dept.label}
        onTabChange={(label) => {
          const found = DEPTS.find((item) => item.label === label);
          if (found) setDept(found.id);
        }}
      />

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-5 py-4">
        <div>
          <h2 className="font-display text-[20px] font-semibold text-ink">{dept.title}</h2>
          <div className="mt-1 text-[12px] text-ink-muted">{dept.steps.length} steps, from opening to closing</div>
        </div>
        <StatusPill tone="gray">Step {currentStep + 1} selected</StatusPill>
      </section>

      <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
        {dept.steps.map((item, index) => (
          <li key={item.title}>
            <button
              type="button"
              aria-pressed={index === currentStep}
              onClick={() => setStep(index)}
              className={cn(
                'flex w-full flex-wrap items-start gap-3 rounded-xl border bg-white px-[18px] py-4 text-left md:gap-6',
                index === currentStep ? 'border-brand bg-[#F7F9FF] outline outline-1 outline-brand' : 'border-line hover:border-[#B9C3D6]',
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold',
                  index === currentStep ? 'bg-brand text-white' : 'bg-[#EEF0F3] text-ink',
                )}
              >
                {index + 1}
              </span>
              <span className="flex min-w-0 flex-[2_1_260px] flex-col gap-1">
                <span className="text-[15px] font-semibold text-ink">{item.title}</span>
                <span className="text-[13px] text-ink-2">{item.detail}</span>
              </span>
              <span className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
                <span className="text-[12px] text-ink-muted">Where in the CRM</span>
                <span className="flex flex-wrap gap-1.5">
                  {item.where.map((place) => (
                    <span key={place} className="rounded-md bg-[#E8EEFC] px-2 py-[3px] text-[12px] text-[#1A44B8]">
                      {place}
                    </span>
                  ))}
                </span>
              </span>
              <span className="flex min-w-0 flex-[1_1_180px] flex-col gap-1.5">
                <span className="text-[12px] text-ink-muted">Done when</span>
                <span className="text-[13px] text-ink">{item.done}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <section className="flex flex-wrap items-center justify-between gap-3.5 rounded-xl bg-ink px-5 py-[18px] text-white">
        <div className="min-w-[320px] flex-1">
          <div className="text-[12px] text-[#B7BDC8]">Hand-off</div>
          <div className="mt-1 text-[15px]">{dept.handoff}</div>
        </div>
        {dept.next ? (
          <Button variant="secondary" onClick={() => setDept(dept.next!)}>
            Go to {dept.nextLabel} →
          </Button>
        ) : null}
      </section>

      <PanelList
        sections={[
          {
            title: 'Automatic hand-offs between departments',
            items: [
              { title: 'Opportunity marked Won', detail: 'A job is created in the operations Pipeline' },
              { title: 'POD uploaded', detail: 'The job is ready to invoice' },
              { title: 'Invoice 30 days overdue', detail: 'Credit hold blocks new bookings' },
            ],
          },
        ]}
      />
    </div>
  );
}

export default function WorkflowsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink-muted">Loading workflows…</p>}>
      <WorkflowsPageInner />
    </Suspense>
  );
}
