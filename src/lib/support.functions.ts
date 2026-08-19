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
    // Check if user is authenticated to link the ticket
    const { data: { session } } = await supabase.auth.getSession();
    
    const { error } = await supabase
      .from("contact_messages")
      .insert({
        name: data.name,
        email: data.email,
        subject: data.subject,
        message: data.message,
        kind: "support",
        metadata: { source: "support_form" } as any,
        user_id: session?.user?.id as any,
      } as any);

    if (error) throw new Error(error.message);
    return { success: true };
  });

export const listSupportTickets = createServerFn({ method: "GET" })
  .handler(async () => {
    const { data, error } = await supabase
      .from("contact_messages")
      .select("*")
      .eq("kind", "support")
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return data;
  });

export const updateTicketStatus = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string(), status: z.string(), notes: z.string().optional() }).parse(data))
  .handler(async ({ data }) => {
    const { error } = await supabase
      .from("contact_messages")
      .update({ 
        admin_notes: data.notes || null,
        is_read: data.status === "resolved",
        updated_at: new Date().toISOString() 
      } as any)
      .eq("id", data.id);

    if (error) throw new Error(error.message);
    return { success: true };
  });
