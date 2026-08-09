import {
  FaUserCircle,
  FaWallet,
  FaShieldAlt,
  FaMoon,
  FaSignOutAlt,
} from 'react-icons/fa';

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
  },
  {
    icon: FaWallet,
    label: 'Wallet',
    desc: 'Manage balance & payments',
  },
  {
    icon: FaShieldAlt,
    label: 'Security',
    desc: 'Password & 2FA settings',
  },
  {
    icon: FaMoon,
    label: 'Appearance',
    desc: 'Theme & display',
  },
  {
    icon: FaSignOutAlt,
    label: 'Logout',
    desc: 'End your session',
    danger: true,
  },
];

const DropdownMenu2 = () => {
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

      <DropdownMenuContent align="end" className="w-64 p-2">
        <div className="px-3 py-2">
          <p className="text-sm font-semibold text-foreground">Welcome back</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage your account & settings
          </p>
        </div>

        <div className="h-px bg-border my-1" />

        <div className="space-y-1">
          {listItems.map((item, index) => (
            <DropdownMenuItem
              key={index}
              className={cn(
                "flex items-start gap-3 p-2.5 cursor-pointer rounded-md transition-colors",
                item.danger 
                  ? "text-destructive hover:bg-destructive/10 hover:text-destructive focus:bg-destructive/10 focus:text-destructive" 
                  : "hover:bg-muted focus:bg-muted"
              )}
            >
              <item.icon className={cn("size-4 mt-0.5", item.danger ? "text-destructive" : "text-muted-foreground")} />
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">{item.label}</span>
                <span className="text-[11px] text-muted-foreground leading-tight">
                  {item.desc}
                </span>
              </div>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default DropdownMenu2;
