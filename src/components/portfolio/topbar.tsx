import { Bell, Search, Command } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/admin/NotificationBell";
import { AdminLanguageSwitcher } from "@/components/admin/LanguageSwitcher";
import { useLocation, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { AdminSearchModal } from "../admin/AdminSearchModal";


export function DashboardTopbar() {
  const location = useLocation();
  const path = location.pathname;
  const [searchOpen, setSearchOpen] = useState(false);
  
  const getBreadcrumb = () => {
    if (path === "/admin") return "Overview";
    if (path.startsWith("/admin/orders")) return "Orders";
    if (path.startsWith("/admin/products")) return "Inventory";
    if (path.startsWith("/admin/customers")) return "Customers";
    if (path.startsWith("/admin/settings")) return "Settings";
    return "Admin CMS";
  };

  return (
    <header className="sticky top-0 z-20 flex items-center h-16 border-b border-border/50 bg-background/90 px-4 backdrop-blur-md lg:px-8">
      <SidebarTrigger className="-ml-2 mr-2" />
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-serif font-normal hidden sm:block">{getBreadcrumb()}</h2>
        <span className="hidden sm:block text-muted-foreground/30">/</span>
        <span className="text-xs font-bold uppercase tracking-widest text-primary bg-primary/10 px-2 py-0.5 rounded hidden lg:block">
          VeggieDoor
        </span>
      </div>

      <div className="ml-auto flex items-center gap-2 lg:gap-4">
        <div className="relative w-48 lg:w-64 hidden md:block">
          <button
            onClick={() => setSearchOpen(true)}
            data-search-trigger="true"
            className="flex w-full items-center gap-3 rounded-full bg-muted/50 px-3 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
          >
            <Search className="size-4" />
            <span className="flex-1">Quick search...</span>
            <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded border border-border/50 bg-background px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
              <span className="text-xs">⌘</span>K
            </kbd>
          </button>
        </div>
        
        <AdminSearchModal open={searchOpen} onOpenChange={setSearchOpen} />

        <div className="flex items-center gap-1">
          <AdminLanguageSwitcher />
          <NotificationBell />
        </div>

        <div className="h-8 w-px bg-border/50 mx-1 hidden sm:block" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="rounded-full px-1 hover:bg-muted h-10">
              <div className="flex items-center gap-2 pr-2">
                <Avatar className="size-8 ring-2 ring-background ring-offset-2 ring-offset-primary/20">
                  <AvatarFallback className="bg-primary text-primary-foreground font-bold text-[10px]">
                    AD
                  </AvatarFallback>
                </Avatar>
                <span className="hidden lg:inline text-sm font-semibold">Administrator</span>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-2xl">
            <DropdownMenuLabel>Admin Controls</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="rounded-xl">
               <Link to="/admin/settings">System Settings</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="rounded-xl">
               <Link to="/admin/roles">Roles & Access</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="rounded-xl">
               <a href="/" target="_blank">View Storefront</a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}