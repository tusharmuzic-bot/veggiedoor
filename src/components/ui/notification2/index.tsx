import React from 'react';
import {
  RiBellFill,
  RiCheckDoubleFill,
  RiCircleFill,
  RiSettings4Line,
} from 'react-icons/ri';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';

export type UpdateType = 'pull_request' | 'alert' | 'team' | 'deploy' | 'doc';
export type UpdatePriority = 'urgent' | 'normal' | 'low';
export type UpdateTab = 'all' | 'unread' | 'mentions';

export interface UpdateAuthor {
  name: string;
  initials: string;
  avatar?: string;
}

export interface TeamUpdate {
  id: string;
  type: UpdateType;
  priority: UpdatePriority;
  author: UpdateAuthor;
  project: string;
  message: string;
  detail?: string;
  timestamp: string;
  isUnread: boolean;
  isMention: boolean;
}

export interface Notification2Props {
  heading?: string;
  updates?: TeamUpdate[];
  className?: string;
  onMarkAllRead?: () => Promise<void>;
  isLoading?: boolean;
  onUpdateClick?: (update: TeamUpdate) => void;
  onTabChange?: (tab: string) => void;
}

const TypeLabelMap: Record<UpdateType, string> = {
  pull_request: 'Pull Request',
  alert: 'Alert',
  team: 'Team',
  deploy: 'Deploy',
  doc: 'Docs',
};

const defaultUpdates: TeamUpdate[] = [
  {
    id: '1',
    type: 'alert',
    priority: 'urgent',
    author: {
      name: 'Ops Monitor',
      initials: 'OM',
    },
    project: 'Infrastructure',
    message: 'Production database CPU spiked above 90%',
    detail:
      'Auto-scaling triggered. A new replica node has been provisioned and is now handling read traffic.',
    timestamp: '2m ago',
    isUnread: true,
    isMention: false,
  },
  {
    id: '2',
    type: 'pull_request',
    priority: 'normal',
    author: {
      name: 'Leo Hayashi',
      initials: 'LH',
      avatar: 'https://assets.watermelon.sh/wm_alex.png',
    },
    project: 'Nebula base-ui',
    message: 'PR #241 — Refactor token pipeline ready for review',
    timestamp: '18m ago',
    isUnread: true,
    isMention: true,
  },
  {
    id: '3',
    type: 'deploy',
    priority: 'normal',
    author: {
      name: 'CI Runner',
      initials: 'CI',
    },
    project: 'API Gateway',
    message: 'v3.7.1 deployed to staging successfully',
    detail: '42 tests passed · Build time 1m 34s · No regressions detected.',
    timestamp: '1h ago',
    isUnread: true,
    isMention: false,
  },
  {
    id: '4',
    type: 'team',
    priority: 'low',
    author: {
      name: 'Maya Osei',
      initials: 'MO',
      avatar: 'https://assets.watermelon.sh/wm_emma.png',
    },
    project: 'Nebula base-ui',
    message: 'Invited Priya Sharma to the Design Tokens workspace',
    timestamp: '3h ago',
    isUnread: false,
    isMention: false,
  },
  {
    id: '5',
    type: 'doc',
    priority: 'low',
    author: {
      name: 'James Okafor',
      initials: 'JO',
      avatar: 'https://assets.watermelon.sh/wm_ben.png',
    },
    project: 'API Gateway',
    message: 'Updated the authentication flow runbook',
    timestamp: 'Yesterday',
    isUnread: false,
    isMention: true,
  },
  {
    id: '6',
    type: 'pull_request',
    priority: 'normal',
    author: {
      name: 'Priya Sharma',
      initials: 'PS',
      avatar: 'https://assets.watermelon.sh/wm_mia.png',
    },
    project: 'Infrastructure',
    message: 'PR #198 — Kubernetes node pool migration merged',
    timestamp: 'Yesterday',
    isUnread: false,
    isMention: false,
  },
];

export default function Notification2({
  heading = 'Team Updates',
  updates = defaultUpdates,
  className,
  onMarkAllRead,
  isLoading = false,
  onUpdateClick,
  onTabChange,
  showPreferences = false,
  onTogglePreferences,
}: Notification2Props & { 
  showPreferences?: boolean; 
  onTogglePreferences?: () => void;
}) {
  const unreadCount = updates.filter((u) => u.isUnread).length;

  if (showPreferences) {
    return (
      <Card className={cn('w-full max-w-md border-none shadow-none bg-transparent', className)}>
        <CardHeader className="px-6 py-4 border-b">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Preferences</h3>
            <Button variant="ghost" size="sm" onClick={onTogglePreferences}>
              Back
            </Button>
          </div>
        </CardHeader>
        <div className="p-0">
          {/* This will be rendered inside the bell components using the new panel */}
        </div>
      </Card>
    );
  }

  return (
    <Card className={cn('w-full max-w-md border-none shadow-none bg-transparent', className)}>
      <CardHeader className="px-6 py-4 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10">
              <RiBellFill className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">{heading}</h3>
              <p className="text-sm text-muted-foreground">
                {unreadCount} unread · {updates.length} total
              </p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-primary hover:text-primary hover:bg-primary/5 gap-2 disabled:opacity-50"
            disabled={isLoading || unreadCount === 0}
            onClick={(e) => {
              e.stopPropagation();
              void onMarkAllRead?.();
            }}
          >
            <RiCheckDoubleFill className={cn("w-4 h-4", isLoading && "animate-pulse")} />
            {isLoading ? "Marking..." : "Mark all read"}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground h-8 w-8"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePreferences?.();
            }}
            aria-label="Notification Preferences"
          >
            <RiSettings4Line className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      
      <Tabs defaultValue="all" className="w-full" onValueChange={onTabChange}>
        <div className="px-6 py-2 border-b">
          <TabsList className="h-9 w-full justify-start bg-transparent p-0 gap-6">
            <TabsTrigger 
              value="all" 
              className="px-0 py-2 bg-transparent data-[state=active]:bg-transparent border-b-2 border-transparent data-[state=active]:border-primary rounded-none shadow-none font-medium"
            >
              All updates
            </TabsTrigger>
            <TabsTrigger 
              value="unread" 
              className="px-0 py-2 bg-transparent data-[state=active]:bg-transparent border-b-2 border-transparent data-[state=active]:border-primary rounded-none shadow-none font-medium gap-2"
            >
              Unread
              {unreadCount > 0 && (
                <Badge variant="secondary" className="rounded-full px-1.5 h-5 min-w-[20px] justify-center bg-primary/10 text-primary border-none">
                  {unreadCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        <ScrollArea className="h-[400px]">
          <TabsContent value="all" className="m-0">
            <UpdateList updates={updates} onUpdateClick={onUpdateClick} />
          </TabsContent>
          <TabsContent value="unread" className="m-0">
            <UpdateList updates={updates.filter(u => u.isUnread)} onUpdateClick={onUpdateClick} />
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </Card>
  );
}

function UpdateList({ updates, onUpdateClick }: { updates: TeamUpdate[]; onUpdateClick?: (u: TeamUpdate) => void }) {
  if (updates.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
        <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mb-4">
          <RiBellFill className="w-6 h-6 text-muted-foreground/50" />
        </div>
        <p className="text-sm text-muted-foreground font-medium">Nothing here yet</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col divide-y">
      {updates.map((update) => (
        <UpdateRow key={update.id} update={update} onClick={() => onUpdateClick?.(update)} />
      ))}
    </div>
  );
}

function UpdateRow({ update, onClick }: { update: TeamUpdate; onClick?: () => void }) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick?.();
    }
  };

  return (
    <div 
      className={cn(
        "flex gap-4 p-6 hover:bg-muted/30 transition-colors cursor-pointer relative focus-visible:bg-muted/50 outline-none",
        update.isUnread && "bg-primary/[0.02]"
      )} 
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`${update.isUnread ? 'Unread: ' : ''}${update.author.name}, ${update.project}. ${update.message}. Received ${update.timestamp}`}
    >
      <div className="shrink-0">
        <Avatar className="w-10 h-10 border-2 border-background shadow-sm">
          <AvatarImage src={update.author.avatar} alt="" />
          <AvatarFallback className="bg-muted text-xs font-semibold">
            {update.author.initials}
          </AvatarFallback>
        </Avatar>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm truncate">{update.author.name}</span>
            <span className="text-xs text-muted-foreground/60 shrink-0" aria-hidden="true">•</span>
            <span className="text-xs font-medium text-muted-foreground">{TypeLabelMap[update.type]}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] text-muted-foreground/60">{update.timestamp}</span>
            {update.isUnread && (
              <RiCircleFill className="w-2 h-2 text-primary" aria-hidden="true" />
            )}
          </div>
        </div>

        <div className="text-xs text-primary font-medium mb-1 truncate">
          {update.project}
        </div>

        <div className="text-sm text-foreground/80 leading-relaxed mb-2">
          {update.message}
        </div>

        {update.detail && (
          <div className="p-3 rounded-lg bg-muted/40 border border-muted-foreground/5">
            <p className="text-xs text-muted-foreground leading-relaxed italic">
              {update.detail}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
