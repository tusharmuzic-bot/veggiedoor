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
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Quick search..."
            className="rounded-full pl-9 pr-8 bg-muted/50 border-none shadow-none focus-visible:ring-2 focus-visible:ring-primary/20 h-9"
          />
        </div>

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