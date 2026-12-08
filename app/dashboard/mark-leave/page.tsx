import { redirect } from 'next/navigation';

export default function MarkLeavePage() {
  redirect('/dashboard/leave-approvals?tab=mark');
}