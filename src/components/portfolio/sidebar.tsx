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

const groups = [
  {
    label: "WORKSPACE",
    items: [
      { icon: LayoutGrid, label: "Overview", to: "/admin", count: "" },
      { icon: MessageSquareMore, label: "Policy Threads", to: "/admin/messages", count: "123" },
      { icon: FileText, label: "Documents", to: "/admin/media", count: "3,154" },
      { icon: BadgeHelp, label: "Claims Hub", to: "/admin/orders", count: "" },
      { icon: RefreshCcw, label: "Renewals", to: "/admin/bulk", count: "" },
    ],
  },
  {
    label: "TEAM",
    items: [
      { icon: UsersRound, label: "Clients", to: "/admin/customers", count: "" },
      { icon: FolderOpen, label: "Shared Portfolio", to: "/admin/homepage", count: "" },
    ],
  },
  {
    label: "CONFIGURE",
    items: [
      { icon: Link2, label: "Integrations", to: "/admin/webhooks", count: "" },
      { icon: Settings, label: "Settings", to: "/admin/settings", count: "" },
    ],
  },
] as const;

function Logo() {
  return (
    <div className="flex items-center gap-3 px-2 py-4">
      <div className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
        <LogoIcon className="size-5" />
      </div>
      <span className="font-serif text-xl tracking-tight">Watermelon</span>
    </div>
  );
}

export function DashboardSidebar() {
  const location = useLocation();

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
                  const isActive = location.pathname === item.to;
                  return (
                    <SidebarMenuItem key={item.label} className="mb-1">
                      <SidebarMenuButton asChild isActive={isActive} className={`rounded-xl px-3 py-5 transition-all duration-200 ${isActive ? 'bg-primary/10 text-primary hover:bg-primary/20' : 'hover:bg-muted/50'}`}>
                        <Link to={item.to as any}>
                          <item.icon className={`size-4 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                          <span className="font-semibold text-sm">{item.label}</span>
                          {item.count ? (
                            <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                              {item.count}
                            </span>
                          ) : null}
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
        <Card className="bg-primary/5 border-none p-4 rounded-2xl relative overflow-hidden group">
          <div className="absolute -top-12 -right-12 size-24 rounded-full bg-primary/10 blur-2xl transition-transform group-hover:scale-150" />
          
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <ArrowUpRight className="size-4" />
              </div>
            </div>
            
            <p className="text-xs font-semibold text-foreground/80 mb-2">Policy queries today</p>
            <div className="flex items-end justify-between mb-3">
              <span className="text-lg font-serif">714/1000</span>
            </div>
            
            <div className="flex gap-1 mb-4 h-1 items-end">
              {Array.from({ length: 30 }).map((_, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded-full ${i < 20 ? 'bg-primary' : 'bg-primary/20'}`}
                  style={{ height: `${i % 2 === 0 ? 100 : 60}%` }}
                />
              ))}
            </div>
            
            <Button size="sm" className="w-full rounded-xl text-xs font-bold shadow-none">
              Upgrade plan
            </Button>
          </div>
        </Card>
        
        <div className="flex flex-col gap-1">
          <Button variant="ghost" className="justify-start gap-3 rounded-xl px-3 py-5 text-muted-foreground hover:text-foreground hover:bg-muted/50">
            <HelpCircle className="size-4" />
            <span className="font-semibold text-sm">Help</span>
          </Button>
          <Button variant="ghost" className="justify-start gap-3 rounded-xl px-3 py-5 text-muted-foreground hover:text-foreground hover:bg-muted/50">
            <UserRound className="size-4" />
            <span className="font-semibold text-sm">Profile</span>
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
