import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const reportSchema = z.object({
  message: z.string().min(1).max(2000),
  stack: z.string().max(20000).optional(),
  route: z.string().max(500).optional(),
  mechanism: z.string().max(64).optional(),
  release: z.string().max(120).optional(),
  userAgent: z.string().max(500).optional(),
  userId: z.string().uuid().optional(),
  replayId: z.string().uuid().optional(),
  context: z.record(z.unknown()).optional(),
});

export const reportClientError = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => reportSchema.parse(data))
  .handler(async ({ data }) => {
    const { recordErrorEvent } = await import("./error-reporting.server");
    return recordErrorEvent({ ...data, source: "client" });
  });
