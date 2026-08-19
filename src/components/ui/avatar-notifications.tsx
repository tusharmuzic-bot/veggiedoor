"use client"

import * as React from "react"
import { Bell, X, CheckCheck, Settings2, RefreshCcw, AlertCircle, ChevronRight, Filter } from "lucide-react"
import { Link } from "@tanstack/react-router"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export interface NotificationItem {
  id: string
  user: string
  avatarUrl?: string
  initials?: string
  message: string
  time: string
  isUnread?: boolean
  detail?: string
  onClick?: () => void
}

interface AvatarNotificationsProps {
  items?: NotificationItem[]
  unreadCount?: number
  heading?: string
  isLoading?: boolean
  isLoadingMore?: boolean
  hasMore?: boolean
  onLoadMore?: () => void
  error?: Error | string | null
  onMarkAllRead?: () => void
  onTogglePreferences?: () => void
  onClearAll?: () => void
  onRetry?: () => void
  onFilterChange?: (category: string) => void
  activeFilter?: string
  availableCategories?: { id: string, label: string }[]
  className?: string
}

export default function AvatarNotifications({ 
  items = [], 
  unreadCount = 0,
  heading = "Notifications",
  isLoading = false,
  isLoadingMore = false,
  hasMore = false,
  onLoadMore,
  error,
  onMarkAllRead,
  onTogglePreferences,
  onClearAll,
  onRetry,
  onFilterChange,
  activeFilter = "all",
  availableCategories = [],
  className
}: AvatarNotificationsProps) {
  const hasNotifications = items.length > 0
  const [showFilters, setShowFilters] = React.useState(false)

  const observerTarget = React.useRef(null)

  React.useEffect(() => {
    if (!hasMore || isLoadingMore || !onLoadMore) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onLoadMore()
        }
      },
      { threshold: 1.0 }
    )

    if (observerTarget.current) {
      observer.observe(observerTarget.current)
    }

    return () => observer.disconnect()
  }, [hasMore, isLoadingMore, onLoadMore])

  return (
    <div className={cn("relative", className)}>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative h-11 w-11 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-all duration-200"
            aria-label={unreadCount > 0 ? `${heading}, ${unreadCount} unread` : heading}
          >
            <Bell className="h-[1.2rem] w-[1.2rem]" />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 flex h-3.5 w-3.5 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-primary"></span>
              </span>
            )}
          </Button>
        </PopoverTrigger>

        <PopoverContent 
          align="end" 
          sideOffset={8}
          className="w-80 sm:w-96 p-0 border-border/40 shadow-2xl backdrop-blur-sm overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-border/40 px-4 py-3 bg-muted/30">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm">{heading}</span>
              {unreadCount > 0 && (
                <span className="flex h-5 items-center justify-center rounded-full bg-primary/10 px-2 text-[10px] font-bold text-primary">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {onFilterChange && (
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className={cn(
                    "h-8 w-8 transition-colors",
                    showFilters || activeFilter !== "all" ? "text-primary" : "text-muted-foreground hover:text-primary"
                  )}
                  onClick={() => setShowFilters(!showFilters)}
                  title="Filter by category"
                >
                  <Filter className="h-4 w-4" />
                </Button>
              )}
              {onMarkAllRead && (
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8 text-muted-foreground hover:text-primary transition-colors"
                  onClick={onMarkAllRead}
                  disabled={isLoading || unreadCount === 0}
                  title="Mark all as read"
                >
                  <CheckCheck className="h-4 w-4" />
                </Button>
              )}
              {onTogglePreferences && (
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8 text-muted-foreground hover:text-foreground transition-colors"
                  onClick={onTogglePreferences}
                  title="Preferences"
                >
                  <Settings2 className="h-4 w-4" />
                </Button>
              )}
              {onClearAll && (
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8 text-muted-foreground hover:text-destructive transition-colors"
                  onClick={onClearAll}
                  title="Clear all"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {showFilters && onFilterChange && (
            <div 
              className="flex flex-wrap gap-1.5 p-3 bg-muted/20 border-b border-border/40 animate-in slide-in-from-top-2 duration-200"
              role="group"
              aria-label="Filter notifications"
            >
              <Button
                variant={activeFilter === "all" ? "default" : "outline"}
                size="sm"
                className="h-7 px-2.5 text-[10px] font-bold uppercase"
                onClick={() => onFilterChange("all")}
                aria-pressed={activeFilter === "all"}
              >
                All
              </Button>
              {availableCategories.map(cat => (
                <Button
                  key={cat.id}
                  variant={activeFilter === cat.id ? "default" : "outline"}
                  size="sm"
                  className="h-7 px-2.5 text-[10px] font-bold uppercase"
                  onClick={() => onFilterChange(cat.id)}
                  aria-pressed={activeFilter === cat.id}
                >
                  {cat.label}
                </Button>
              ))}
            </div>
          )}


          <div className="max-h-[min(400px,70vh)] overflow-y-auto overflow-x-hidden touch-pan-y overscroll-contain">
            {isLoading && items.length === 0 ? (
              <div className="divide-y divide-border/30" aria-hidden="true">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex gap-3 p-4 animate-pulse">
                    <div className="h-10 w-10 rounded-full bg-muted shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="flex justify-between">
                        <div className="h-3 w-20 bg-muted rounded" />
                        <div className="h-2 w-10 bg-muted rounded" />
                      </div>
                      <div className="h-4 w-full bg-muted rounded" />
                      <div className="h-4 w-2/3 bg-muted rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error && items.length === 0 ? (
              <div 
                className="flex flex-col items-center justify-center py-12 px-6 text-center animate-in zoom-in-95 duration-200"
                role="alert"
              >
                <div className="h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
                  <AlertCircle className="h-6 w-6 text-destructive" />
                </div>
                <p className="text-sm font-semibold text-foreground">Failed to load</p>
                <p className="text-xs text-muted-foreground mt-1 mb-4">
                  {typeof error === 'string' ? error : 'Something went wrong while fetching notifications.'}
                </p>
                {onRetry && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={onRetry}
                    className="h-8 px-4 text-xs font-bold uppercase tracking-tight"
                  >
                    Retry Connection
                  </Button>
                )}
              </div>
            ) : !hasNotifications ? (
              <div className="flex flex-col items-center justify-center py-12 px-6 text-center animate-in fade-in duration-300">
                <div className="h-14 w-14 rounded-full bg-muted/50 flex items-center justify-center mb-4 ring-8 ring-muted/20">
                  <Bell className="h-7 w-7 text-muted-foreground/40" />
                </div>
                <p className="text-sm font-bold text-foreground">Zero notifications</p>
                <p className="text-xs text-muted-foreground mt-2 max-w-[200px] leading-relaxed">
                  We'll notify you when order status updates or system alerts arrive.
                </p>
              </div>
            ) : (

              <div className="divide-y divide-border/30" role="list">
                {items.map((item) => (
                  <div
                    key={item.id}
                    role="listitem"
                    tabIndex={0}
                    className={cn(
                      "relative flex gap-3 p-4 transition-all duration-200 cursor-pointer group active:bg-muted min-h-[80px] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary/40",
                      item.isUnread ? "bg-primary/[0.03] hover:bg-primary/[0.05]" : "hover:bg-muted/50"
                    )}
                    onClick={() => item.onClick?.()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        item.onClick?.();
                      }
                    }}
                    aria-label={`${item.isUnread ? 'Unread notification from ' : 'Notification from '}${item.user}: ${item.message}`}
                  >
                    <div className="relative shrink-0 pt-0.5" aria-hidden="true">
                      <Avatar className="h-10 w-10 border border-border/10 shadow-sm ring-2 ring-transparent group-hover:ring-primary/20 transition-all">
                        <AvatarImage src={item.avatarUrl} alt="" />
                        <AvatarFallback className="bg-muted text-[10px] font-bold">
                          {item.initials || item.user[0]}
                        </AvatarFallback>
                      </Avatar>
                      {item.isUnread && (
                        <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-background bg-primary shadow-sm" />
                      )}
                    </div>
                    
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground truncate tracking-tight">{item.user}</span>
                        <span className="text-[10px] text-muted-foreground font-medium whitespace-nowrap">{item.time}</span>
                      </div>
                      <p className="text-sm text-foreground/80 leading-snug line-clamp-2 font-medium">
                        {item.message}
                      </p>
                      {item.detail && (
                        <div className="mt-2.5 p-2.5 rounded-xl bg-muted/40 border border-border/20 group-hover:bg-muted/60 transition-colors">
                          <p className="text-[11px] text-muted-foreground italic leading-relaxed">
                            {item.detail}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {hasMore && (
                  <div 
                    ref={observerTarget}
                    className="flex justify-center py-6 border-t border-border/10"
                  >
                    {isLoadingMore ? (
                      <div className="flex flex-col items-center gap-2">
                        <RefreshCcw className="h-5 w-5 text-primary animate-spin" />
                        <span className="text-[10px] font-bold uppercase text-muted-foreground animate-pulse">Loading more...</span>
                      </div>
                    ) : (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-[10px] font-bold uppercase tracking-tight text-muted-foreground"
                        onClick={onLoadMore}
                      >
                        Load More
                      </Button>
                    )}

                  </div>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-border/40 p-2 bg-muted/10 grid grid-cols-2 gap-2">
            <Link 
              to="/account/security" 
              onClick={() => (window as any).posthog?.capture('notification_settings_clicked')}
              className="flex items-center justify-center gap-2 rounded-xl py-2 px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground hover:bg-muted transition-all group"
            >
              <Settings2 className="h-3.5 w-3.5 group-hover:rotate-45 transition-transform" />
              Settings
            </Link>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-auto py-2 px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground rounded-xl"
            >
              History
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
