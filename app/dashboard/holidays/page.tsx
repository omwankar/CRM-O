import { redirect } from 'next/navigation';

export default function HolidaysPage() {
  redirect('/dashboard/leave-tracker?tab=holidays');
}