import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Bell, Shield, Package, Percent, Info } from 'lucide-react';
import { useNotifPrefs, setChannelEnabled, SOURCE_LABELS, type NotifSource } from '@/lib/notif-prefs';
import { toast } from 'sonner';

export function NotificationPreferencesPanel({ role = 'customer' }: { role?: 'customer' | 'admin' }) {
  const prefs = useNotifPrefs();
  
  const handleToggle = (source: NotifSource, channel: 'toast' | 'bell', enabled: boolean) => {
    setChannelEnabled(source, channel, enabled);
    toast.success(`${SOURCE_LABELS[source]} ${channel} notifications ${enabled ? 'enabled' : 'disabled'}`);
  };

  const sources: NotifSource[] = role === 'admin' 
    ? ['media-job', 'scheduled-import', 'system']
    : []; // Customers only see database-driven categories from their dedicated page

  return (
    <Card className="border-none shadow-none bg-transparent">
      <CardHeader className="px-6 py-4 border-b">
        <CardTitle className="text-lg flex items-center gap-2">
          <Bell className="w-5 h-5" />
          Notification Preferences
        </CardTitle>
        <CardDescription>
          Choose how you want to be notified about different system events.
        </CardDescription>
      </CardHeader>
      <ScrollArea className="h-[400px]">
        <CardContent className="p-6 space-y-6">
          {sources.length > 0 ? (
            sources.map((source) => (
              <div key={source} className="space-y-4">
                <div className="flex items-center gap-2 font-medium text-sm text-foreground/80">
                  {source === 'system' ? <Shield className="w-4 h-4" /> : source === 'media-job' ? <Package className="w-4 h-4" /> : <Percent className="w-4 h-4" />}
                  {SOURCE_LABELS[source]}
                </div>
                <div className="grid gap-4 pl-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor={`${source}-bell`}>In-app Bell</Label>
                      <p className="text-xs text-muted-foreground">Show in the notification dropdown</p>
                    </div>
                    <Switch
                      id={`${source}-bell`}
                      checked={prefs[source].bell}
                      onCheckedChange={(checked) => handleToggle(source, 'bell', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor={`${source}-toast`}>Desktop Toasts</Label>
                      <p className="text-xs text-muted-foreground">Show temporary popup alerts</p>
                    </div>
                    <Switch
                      id={`${source}-toast`}
                      checked={prefs[source].toast}
                      onCheckedChange={(checked) => handleToggle(source, 'toast', checked)}
                    />
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm text-muted-foreground">Please use the Account Settings to manage your notification preferences.</p>
            </div>
          )}

          <div className="pt-4 border-t">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-primary/5 text-primary text-xs leading-relaxed">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                Emergency alerts and urgent order updates bypass these settings to ensure you never miss critical delivery information.
              </p>
            </div>
          </div>
        </CardContent>
      </ScrollArea>
    </Card>
  );
}
