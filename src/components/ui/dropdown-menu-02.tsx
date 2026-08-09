import {
  FaUserCircle,
  FaWallet,
  FaShieldAlt,
  FaMoon,
  FaSignOutAlt,
} from 'react-icons/fa';
import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const listItems = [
  {
    icon: FaUserCircle,
    label: 'View Profile',
    desc: 'See your public profile',
    to: '/account/profile',
  },
  {
    icon: FaWallet,
    label: 'Wallet',
    desc: 'Manage balance & payments',
    to: '/account/payment-methods',
  },
  {
    icon: FaShieldAlt,
    label: 'Security',
    desc: 'Password & 2FA settings',
    to: '/account/security',
  },
  {
    icon: FaMoon,
    label: 'Appearance',
    desc: 'Theme & display',
    to: '/account/settings',
  },
  {
    icon: FaSignOutAlt,
    label: 'Logout',
    desc: 'End your session',
    danger: true,
    action: 'logout',
  },
];

const DropdownMenu2 = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();

  async function handleSignOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/", replace: true });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 w-10 rounded-full p-0 overflow-hidden border border-border/60">
          <img
            src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=100"
            alt="User profile"
            className="h-full w-full object-cover"
          />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64 p-2 bg-popover/90 backdrop-blur-xl border-border/60 shadow-2xl rounded-2xl">
        <div className="px-3 py-2">
          <p className="text-sm font-semibold text-foreground">Welcome back</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage your account & settings
          </p>
        </div>

        <div className="h-px bg-border my-1" />

        <div className="space-y-1">
          {listItems.map((item, index) => {
            const isLogout = item.action === 'logout';
            const isActive = !isLogout && location.pathname === item.to;
            
            const content = (
              <div className="flex items-start gap-3 w-full">
                <item.icon className={cn(
                  "size-4 mt-0.5 shrink-0", 
                  item.danger ? "text-destructive" : (isActive ? "text-primary" : "text-muted-foreground")
                )} />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className={cn("text-sm font-medium", isActive && "text-primary")}>{item.label}</span>
                  <span className="text-[11px] text-muted-foreground leading-tight truncate">
                    {item.desc}
                  </span>
                </div>
              </div>
            );

            if (isLogout) {
              return (
                <DropdownMenuItem
                  key={index}
                  onClick={handleSignOut}
                  className="flex items-start p-2.5 cursor-pointer rounded-xl transition-colors text-destructive hover:bg-destructive/10 hover:text-destructive focus:bg-destructive/10 focus:text-destructive"
                >
                  {content}
                </DropdownMenuItem>
              );
            }

            return (
              <DropdownMenuItem
                key={index}
                asChild
                className={cn(
                  "flex items-start p-2.5 cursor-pointer rounded-xl transition-colors hover:bg-muted focus:bg-muted",
                  isActive && "bg-primary/5 hover:bg-primary/10"
                )}
              >
                <Link to={item.to as any}>
                  {content}
                </Link>
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default DropdownMenu2;


