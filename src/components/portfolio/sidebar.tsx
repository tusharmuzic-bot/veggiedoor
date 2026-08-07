import {
  ArrowUpRight,
  BadgeHelp,
  FileText,
  FolderOpen,
  HelpCircle,
  LayoutGrid,
  Link2,
  MessageSquareMore,
  RefreshCcw,
  Settings,
  UserRound,
  UsersRound,
  ShoppingBag,
  Store,
  LogOut,
  Bell,
  Languages,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import LogoIcon from "./logo-icon";
import { Link, useLocation } from "@tanstack/react-router";
import { adminSupabase } from "@/integrations/supabase/admin-client";
import { clearAdminCookie, restoreCustomerSession } from "@/lib/admin-session.functions";
import { toast } from "sonner";
import { AdminLanguageSwitcher } from "@/components/admin/LanguageSwitcher";
import { NotificationBell } from "@/components/admin/NotificationBell";

const groups = [
  {
    label: "WORKSPACE",
    items: [
      { icon: LayoutGrid, label: "Overview", to: "/admin" },
      { icon: ShoppingBag, label: "Orders", to: "/admin/orders" },
      { icon: Store, label: "Inventory", to: "/admin/products" },
      { icon: FileText, label: "CMS / Media", to: "/admin/media" },
    ],
  },
  {
    label: "TEAM & CLIENTS",
    items: [
      { icon: UsersRound, label: "Customers", to: "/admin/customers" },
      { icon: FolderOpen, label: "Storefront", to: "/admin/homepage" },
    ],
  },
  {
    label: "CONFIGURE",
    items: [
      { icon: Link2, label: "Integrations", to: "/admin/webhooks" },
      { icon: Settings, label: "Settings", to: "/admin/settings" },
    ],
  },
] as const;

function Logo() {
  return (
    <div className="flex items-center gap-3 px-2 py-4">
      <div className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
        <LogoIcon className="size-5" />
      </div>
      <div className="flex flex-col">
        <span className="font-serif text-lg leading-tight tracking-tight">VeggieDoor</span>
        <span className="text-[10px] font-bold uppercase tracking-widest text-primary/70">Admin CMS</span>
      </div>
    </div>
  );
}

export function DashboardSidebar() {
  const location = useLocation();

  const signOut = async () => {
    await adminSupabase.auth.signOut();
    await clearAdminCookie();
    await restoreCustomerSession();
    toast.success("Signed out of Admin");
  };

  return (
    <Sidebar className="border-r border-border/50 bg-card">
      <SidebarHeader>
        <Logo />
      </SidebarHeader>
      
      <SidebarContent className="px-4 py-2">
        {groups.map((group) => (
          <SidebarGroup key={group.label} className="mb-6">
            <SidebarGroupLabel className="px-2 text-[10px] font-bold tracking-[0.2em] text-muted-foreground uppercase mb-2">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isActive = location.pathname === item.to || (item.to !== '/admin' && location.pathname.startsWith(item.to));
                  return (
                    <SidebarMenuItem key={item.label} className="mb-1">
                      <SidebarMenuButton asChild isActive={isActive} className={`rounded-xl px-3 py-5 transition-all duration-200 ${isActive ? 'bg-primary/10 text-primary hover:bg-primary/20' : 'hover:bg-muted/50'}`}>
                        <Link to={item.to as any}>
                          <item.icon className={`size-4 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                          <span className="font-semibold text-sm">{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      
      <SidebarFooter className="p-4 gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between px-3 py-2">
            <AdminLanguageSwitcher />
            <NotificationBell />
          </div>
          
          <Button 
            variant="ghost" 
            onClick={() => window.open('/?preview=1', '_blank')}
            className="justify-start gap-3 rounded-xl px-3 py-5 text-muted-foreground hover:text-foreground hover:bg-muted/50"
          >
            <Store className="size-4" />
            <span className="font-semibold text-sm">Live Store</span>
          </Button>
          
          <Button 
            variant="ghost" 
            onClick={signOut}
            className="justify-start gap-3 rounded-xl px-3 py-5 text-rose-500 hover:text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="size-4" />
            <span className="font-semibold text-sm">Sign Out</span>
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}