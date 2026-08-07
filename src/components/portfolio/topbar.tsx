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

export function DashboardTopbar() {
  return (
    <header className="sticky top-0 z-20 flex items-center h-16 border-b border-border/50 bg-background/90 px-4 backdrop-blur-md lg:px-8">
      <SidebarTrigger className="-ml-2 mr-2" />
      <h2 className="text-lg font-serif font-normal hidden sm:block">Portfolio Overview</h2>

      <div className="ml-auto flex items-center gap-4">
        <div className="relative w-64 hidden md:block">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search everything..."
            className="rounded-full pl-9 pr-8 bg-muted/50 border-none shadow-none focus-visible:ring-2 focus-visible:ring-primary/20"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 hidden lg:inline-flex items-center gap-1 rounded border border-border/50 bg-background px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            <Command className="size-2.5" /> K
          </kbd>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative rounded-full hover:bg-muted">
              <Bell className="size-5" />
              <span className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-background" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-0 overflow-hidden rounded-2xl">
            <DropdownMenuLabel className="p-4 bg-muted/30">
              <div className="flex items-center justify-between">
                <span>Notifications</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded">
                  3 unread
                </span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="m-0" />
            <div className="max-h-[400px] overflow-y-auto">
              <div className="p-4 hover:bg-muted/50 cursor-pointer border-b border-border/50">
                <p className="text-sm font-semibold">Policy renewal due</p>
                <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                  Acme Corp's general liability policy expires in 2 days.
                </p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-2">
                  2 hours ago
                </p>
              </div>
              <div className="p-4 hover:bg-muted/50 cursor-pointer border-b border-border/50">
                <p className="text-sm font-semibold">New claim filed</p>
                <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                  Jane Doe has filed a new auto insurance claim.
                </p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-2">
                  5 hours ago
                </p>
              </div>
            </div>
            <Button variant="ghost" className="w-full text-xs font-semibold py-3 rounded-none">
              View all notifications
            </Button>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="rounded-full px-1 hover:bg-muted">
              <div className="flex items-center gap-2 pr-2">
                <Avatar className="size-8">
                  <AvatarImage src="" />
                  <AvatarFallback className="bg-primary/10 text-primary font-bold text-[10px]">
                    VP
                  </AvatarFallback>
                </Avatar>
                <span className="hidden lg:inline text-sm font-semibold">Vansh Patel</span>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-2xl">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="rounded-xl">Profile</DropdownMenuItem>
            <DropdownMenuItem className="rounded-xl">Settings</DropdownMenuItem>
            <DropdownMenuItem className="rounded-xl">Billing</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive focus:text-destructive focus:bg-destructive/10 rounded-xl">
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
