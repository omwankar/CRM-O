import { redirect } from 'next/navigation';

export default function BuyersPage() {
  redirect('/dashboard/companies?tab=buyers');
}