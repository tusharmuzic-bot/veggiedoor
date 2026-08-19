import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

const ticketSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  subject: z.string().min(5),
  message: z.string().min(10),
});

export const submitSupportTicket = createServerFn({ method: "POST" })
  .inputValidator((data) => ticketSchema.parse(data))
  .handler(async ({ data }) => {
    const { error } = await supabase
      .from("support_tickets")
      .insert({
        name: data.name,
        email: data.email,
        subject: data.subject,
        message: data.message,
        status: "open",
      });

    if (error) throw new Error(error.message);
    return { success: true };
  });

export const listSupportTickets = createServerFn({ method: "GET" })
  .handler(async ({ context }) => {
    const { data, error } = await supabase
      .from("support_tickets")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return data;
  });

export const updateTicketStatus = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string(), status: z.string() }).parse(data))
  .handler(async ({ data }) => {
    const { error } = await supabase
      .from("support_tickets")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.id);

    if (error) throw new Error(error.message);
    return { success: true };
  });
