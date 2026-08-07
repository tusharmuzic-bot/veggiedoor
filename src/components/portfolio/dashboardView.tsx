import { DashboardTopbar } from './topbar';
import { DashboardContent } from './dashboard-content';

export default function DashboardView() {
  return (
    <div className="flex flex-col min-h-screen">
      <DashboardTopbar />
      <DashboardContent />
    </div>
  );
}
