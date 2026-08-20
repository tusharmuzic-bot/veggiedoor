import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Package,
  Settings,
  ShieldCheck,
  Store,
  ChevronRight,
  LogOut,
  X,
  Ticket,
  LayoutGrid,
  Layers,
  Activity,
  Radio,
  Stethoscope,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  useSidebar,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "@tanstack/react-router";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const menuItems = [
  {
    label: "Core Workspace",
    items: [
      { icon: LayoutDashboard, label: "Overview", href: "/admin" },
      { icon: ShoppingBag, label: "Orders", href: "/admin/orders", search: { q: "", page: 1, sortBy: "created_at", sortOrder: "desc", from: "", to: "", payment_status: "all", orderId: undefined } },
      { icon: Package, label: "Inventory", href: "/admin/products" },
      { icon: Users, label: "Customers", href: "/admin/customers" },
    ],
  },
  {
    label: "Management",
    items: [
      { icon: Ticket, label: "Coupons", href: "/admin/coupons" },
      { icon: LayoutGrid, label: "Categories", href: "/admin/categories" },
      { icon: Layers, label: "Bulk Edit", href: "/admin/bulk" },
      { icon: Activity, label: "Activity Log", href: "/admin/activity" },
    ],
  },
  {
    label: "System",
    items: [
      { icon: ShieldCheck, label: "Security & Logs", href: "/admin/security-content" },
      { icon: Settings, label: "System Settings", href: "/admin/settings" },
      { icon: Radio, label: "Sync Health", href: "/admin/sync-health" },
      { icon: Stethoscope, label: "Diagnostics", href: "/admin/diagnostics" },
    ],
  },
];

export function DashboardSidebar() {
  const location = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();

  const isActive = (href: string) => {
    if (href === "/admin") return location.pathname === "/admin";
    return location.pathname.startsWith(href);
  };

  return (
    <Sidebar className="border-r border-border/50 bg-background/50 backdrop-blur-xl">
      <SidebarHeader className="p-6 border-b border-border/50">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-primary shadow-lg shadow-primary/20">
            <Store className="size-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight">VeggieDoor</h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
              Admin Center
            </p>
          </div>
          {isMobile && (
            <Button
              variant="ghost"
              size="icon"
              className="ml-auto rounded-full"
              onClick={() => setOpenMobile(false)}
            >
              <X className="size-5" />
            </Button>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-4 py-6">
        {menuItems.map((group) => (
          <SidebarGroup key={group.label} className="mb-6">
            <SidebarGroupLabel className="px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/50 mb-2">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.href)}
                      tooltip={item.label}
                      className={cn(
                        "rounded-xl px-3 py-6 transition-all duration-200 group/item",
                        isActive(item.href)
                          ? "bg-primary text-primary-foreground shadow-lg shadow-primary/10"
                          : "hover:bg-muted"
                      )}
                      onClick={() => isMobile && setOpenMobile(false)}
                    >
                      <Link to={item.href as any}>
                        <item.icon className={cn("size-5 mr-3 transition-transform group-hover/item:scale-110", 
                          isActive(item.href) ? "text-primary-foreground" : "text-muted-foreground"
                        )} />
                        <span className="font-semibold">{item.label}</span>
                        {isActive(item.href) && (
                          <ChevronRight className="ml-auto size-4 animate-in fade-in slide-in-from-left-2" />
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        <div className="mt-auto px-2 space-y-4">
          <div className="rounded-2xl bg-amber-500/5 p-4 border border-amber-500/10">
            <div className="flex items-center gap-3 mb-2">
              <div className="size-2 rounded-full bg-amber-500 animate-pulse" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-600">Real-time Sync</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-tight">
              Connected to live order stream. Automated invoices enabled.
            </p>
          </div>

          <div className="rounded-2xl bg-primary/5 p-4 border border-primary/10">
            <div className="flex items-center gap-3 mb-3">
              <div className="size-2 rounded-full bg-primary" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-primary">Live Store</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed mb-3">
              Viewing latest production build of VeggieDoor Storefront.
            </p>
            <Button asChild variant="secondary" size="sm" className="w-full rounded-xl text-xs font-bold shadow-none border-none">
              <a href="/" target="_blank">View Live Site</a>
            </Button>
          </div>
        </div>
      </SidebarContent>

      <SidebarFooter className="p-6 border-t border-border/50">
        <div className="flex items-center gap-3 group cursor-pointer">
          <Avatar className="size-10 border-2 border-background ring-2 ring-primary/20 transition-transform group-hover:scale-105">
            <AvatarImage src="" />
            <AvatarFallback className="bg-primary text-primary-foreground font-bold">AD</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold truncate">Administrator</p>
            <p className="text-[10px] font-medium text-muted-foreground truncate">admin@veggiedoor.com</p>
          </div>
          <LogOut className="size-4 text-muted-foreground group-hover:text-rose-500 transition-colors" />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}