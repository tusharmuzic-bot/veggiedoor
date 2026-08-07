import { DashboardSidebar } from './sidebar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import type { CSSProperties } from 'react';
import { useLocation } from '@tanstack/react-router';
import { DashboardTopbar } from './topbar';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const location = useLocation();
  const isIndex = location.pathname === '/admin' || location.pathname === '/admin/';

  return (
    <SidebarProvider
      className="bg-background text-foreground min-h-screen"
      style={
        {
          '--sidebar-width': '18rem',
          '--sidebar-width-icon': '4rem',
        } as CSSProperties
      }
    >
      <DashboardSidebar />
      <SidebarInset className='bg-background relative overflow-hidden flex flex-col'>
        <div className="absolute -top-24 -left-24 size-96 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 size-96 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
        
        {/* Render topbar for all sub-pages, index handles its own or we can unify here */}
        {!isIndex && <DashboardTopbar />}
        
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}