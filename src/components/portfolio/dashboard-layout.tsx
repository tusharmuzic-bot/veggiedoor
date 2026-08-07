import { DashboardSidebar } from './components/portfolio/sidebar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import type { CSSProperties } from 'react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
      <SidebarInset className='bg-background relative overflow-hidden'>
        <div className="absolute -top-24 -left-24 size-96 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 size-96 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
