import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NotificationBell } from './NotificationBell';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

// Mock dependencies
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
      then: vi.fn((cb) => Promise.resolve(cb({ data: [], error: null }))),
    })),
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
    })),
    removeChannel: vi.fn(),
  },
}));

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    user: { id: 'test-user-id' },
  }),
}));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('NotificationBell - Mark All Read', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('performs optimistic update and rolls back on failure', async () => {
    // Setup initial unread notifications
    const mockNotifications = [
      { id: '1', title: 'Notif 1', opened_at: null, dismissed_at: null, category: 'system' },
    ];
    
    (supabase.from as any).mockImplementation((table: string) => ({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
      then: vi.fn((cb) => {
          if (table === 'notification_deliveries') {
              return Promise.resolve(cb({ data: mockNotifications, error: null }));
          }
          return Promise.resolve(cb({ data: null, error: null }));
      }),
    }));

    render(<NotificationBell />);

    // Open the bell
    const bell = await screen.findByRole('button', { name: /Notifications, 1 unread/i });
    fireEvent.click(bell);

    // Click Mark All Read
    const markAllBtn = await screen.findByRole('button', { name: /Mark all read/i });
    
    // Mock update to fail
    (supabase.from as any).mockImplementation((table: string) => ({
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
      then: vi.fn((cb) => Promise.resolve(cb({ error: new Error('DB Error') }))),
    }));

    fireEvent.click(markAllBtn);

    // Verify optimistic UI change (badge should update)
    // In our case, the unread count in useMemo should become 0
    await waitFor(() => {
        expect(screen.queryByText('1')).toBeNull();
    });

    // Verify rollback after failure and retries
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Sync failed'), expect.anything());
      // Badge should reappear
      expect(screen.getByText('1')).toBeDefined();
    }, { timeout: 10000 });
  });
});
