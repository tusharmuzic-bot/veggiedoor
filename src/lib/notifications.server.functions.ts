import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { 
  markAllNotificationsReadInternal, 
  markNotificationReadInternal, 
  getNotificationsInternal 
} from "./notifications.server";

/**
 * Server-side helper to mark notifications as read to ensure consistency.
 */
export const markAllNotificationsReadServer = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    return markAllNotificationsReadInternal(data.userId);
  });

export const markNotificationReadServer = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    return markNotificationReadInternal(data.id);
  });

export const getNotificationsServer = createServerFn({ method: "GET" })
  .inputValidator((data) => 
    z.object({ 
      userId: z.string().uuid(),
      page: z.number().optional().default(0),
      pageSize: z.number().optional().default(20),
      category: z.string().optional()
    }).parse(data)
  )
  .handler(async ({ data }) => {
    return getNotificationsInternal(data);
  });

