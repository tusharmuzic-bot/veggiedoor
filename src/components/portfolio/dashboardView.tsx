import { DashboardTopbar } from './topbar';
import { DashboardContent } from './dashboard-content';

export function DashboardView() {
  return (
    <div className="flex flex-col flex-1">
      <DashboardTopbar />
      <DashboardContent />
    </div>
  );
}

export default DashboardView;
