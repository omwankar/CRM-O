import { DashboardSidebar } from '@/components/DashboardSidebar';
import { DashboardMain } from '@/components/DashboardMain';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-svh min-h-0 w-screen flex-col overflow-hidden bg-ground md:flex-row">
      <DashboardSidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <DashboardMain>{children}</DashboardMain>
      </div>
    </div>
  );
}
