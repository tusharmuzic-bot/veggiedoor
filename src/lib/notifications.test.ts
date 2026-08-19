import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getNotificationsServer } from '../../src/lib/notifications.server.functions';

// Mock supabaseAdmin
vi.mock('@/integrations/supabase/client.server', () => ({
  supabaseAdmin: {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
  }
}));

import { supabaseAdmin } from '@/integrations/supabase/client.server';

describe('getNotificationsServer', () => {
  const userId = '00000000-0000-0000-0000-000000000000';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should fetch notifications with correct pagination', async () => {
    const mockData = [{ id: '1', title: 'Notif 1' }, { id: '2', title: 'Notif 2' }];
    (supabaseAdmin.from as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: mockData, count: 50, error: null }),
    });

    const result = await getNotificationsServer({ 
      data: { userId, page: 0, pageSize: 20 } 
    });

    expect(supabaseAdmin.from).toHaveBeenCalledWith('notification_deliveries');
    expect(supabaseAdmin.from('notification_deliveries').range).toHaveBeenCalledWith(0, 19);
    expect(result.notifications).toEqual(mockData);
    expect(result.hasMore).toBe(true);
    expect(result.totalCount).toBe(50);
  });

  it('should handle category filtering', async () => {
    const category = 'order_update';
    (supabaseAdmin.from as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: [], count: 0, error: null }),
    });

    await getNotificationsServer({ 
      data: { userId, category } 
    });

    // Check that eq was called with the category
    expect(supabaseAdmin.from('notification_deliveries').eq).toHaveBeenCalledWith('category', category);
  });

  it('should calculate hasMore correctly on the last page', async () => {
    (supabaseAdmin.from as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: Array(5), count: 25, error: null }),
    });

    const result = await getNotificationsServer({ 
      data: { userId, page: 1, pageSize: 20 } // Range 20-39
    });

    expect(result.hasMore).toBe(false);
  });

  it('should throw error when Supabase fails', async () => {
    (supabaseAdmin.from as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: null, count: 0, error: { message: 'DB Error' } }),
    });

    await expect(getNotificationsServer({ data: { userId } }))
      .rejects.toThrow('Failed to fetch notifications');
  });
});
