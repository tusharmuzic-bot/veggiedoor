import type { ComponentPropsWithoutRef } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NotificationBell } from "./NotificationBell";

const mocks = vi.hoisted(() => ({
  user: { id: "test-user-id" },
  getNotifications: vi.fn(),
  markAll: vi.fn(),
  markOne: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gt: vi.fn(async () => ({ data: [] })),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    })),
    channel: vi.fn(() => ({ on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() })),
    removeChannel: vi.fn(),
  },
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/lib/notification-monitor", () => ({ checkNotificationDesync: vi.fn(async () => undefined) }));
vi.mock("@/lib/notifications.server.functions", () => ({
  getNotificationsServer: mocks.getNotifications,
  markAllNotificationsReadServer: mocks.markAll,
  markNotificationReadServer: mocks.markOne,
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: <T,>(fn: T) => fn }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  Link: ({ to, ...props }: ComponentPropsWithoutRef<"a"> & { to: string }) => (
    <a href={to} {...props} />
  ),
}));

describe("NotificationBell", () => {
  it("marks all read optimistically and restores the unread count when the server rejects it", async () => {
    mocks.getNotifications.mockResolvedValue({
      notifications: [{
        id: "notification-1",
        title: "Test notification",
        opened_at: null,
        dismissed_at: null,
        category: "system",
        sent_at: "2026-01-01T00:00:00Z",
      }],
      hasMore: false,
    });
    let finishFirstAttempt!: (value: { success: boolean }) => void;
    mocks.markAll.mockResolvedValue({ success: false }).mockReturnValueOnce(
      new Promise((resolve) => { finishFirstAttempt = resolve; }),
    );

    render(<NotificationBell />);
    fireEvent.click(await screen.findByRole("button", { name: /Notifications, 1 unread/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Mark all as read/i }));
    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();

    await act(async () => finishFirstAttempt({ success: false }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Notifications, 1 unread/i })).toBeInTheDocument();
    });
    expect(mocks.markAll).toHaveBeenCalledTimes(3);
  });
});
