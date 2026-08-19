import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getNotificationsInternal } from './notifications.server';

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

describe('getNotificationsInternal', () => {
  const userId = '00000000-0000-0000-0000-000000000000';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should fetch notifications with correct pagination', async () => {
    const mockData = [{ id: '1', title: 'Notif 1' }, { id: '2', title: 'Notif 2' }];
    const fromSpy = vi.spyOn(supabaseAdmin, 'from').mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: mockData, count: 50, error: null }),
    } as any);

    const result = await getNotificationsInternal({ 
      userId, page: 0, pageSize: 20 
    });

    expect(fromSpy).toHaveBeenCalledWith('notification_deliveries');
    expect(result.notifications).toEqual(mockData);
    expect(result.hasMore).toBe(true);
    expect(result.totalCount).toBe(50);
  });

  it('should handle category filtering', async () => {
    const category = 'order_update';
    const eqSpy = vi.fn().mockReturnThis();
    vi.spyOn(supabaseAdmin, 'from').mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: eqSpy,
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: [], count: 0, error: null }),
    } as any);

    await getNotificationsInternal({ 
      userId, category 
    });

    expect(eqSpy).toHaveBeenCalledWith('category', category);
  });

  it('should calculate hasMore correctly on the last page', async () => {
    vi.spyOn(supabaseAdmin, 'from').mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: Array(5), count: 25, error: null }),
    } as any);

    const result = await getNotificationsInternal({ 
      userId, page: 1, pageSize: 20 
    });

    expect(result.hasMore).toBe(false);
  });

  it('should throw error when Supabase fails', async () => {
    vi.spyOn(supabaseAdmin, 'from').mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: null, count: 0, error: { message: 'DB Error' } }),
    } as any);

    await expect(getNotificationsInternal({ userId }))
      .rejects.toThrow('Failed to fetch notifications');
  });
});
