import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Tables } from "@/integrations/supabase/types";

type RiderApplicationInsert = Tables<"rider_applications">["Insert"];

export const submitRiderApplication = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({
      name: z.string().min(2),
      email: z.string().email(),
      phone: z.string().min(10),
      vehicle_type: z.string().optional(),
      experience_years: z.string().optional(),
      kyc_documents_url: z.record(z.string()).optional(),
      photo_url: z.string().optional(),
    }).parse(data)
  )
  .handler(async ({ data }) => {
    const { error } = await supabase
      .from("rider_applications")
      .insert({
        name: data.name,
        email: data.email,
        phone: data.phone,
        vehicle_type: data.vehicle_type,
        experience_years: data.experience_years,
        kyc_documents_url: data.kyc_documents_url as any,
        photo_url: data.photo_url,
        status: 'pending'
      } as any);

    if (error) throw error;
    return { ok: true };
  });

export const listRiderApplications = createServerFn({ method: "GET" })
  .handler(async () => {
    const { data, error } = await supabase
      .from("rider_applications")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data;
  });

export const approveRiderApplication = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    // 1. Get application details
    const { data: app, error: appError } = await supabaseAdmin
      .from("rider_applications")
      .select("*")
      .eq("id", data.id)
      .single();
    
    if (appError || !app) throw new Error("Application not found");
    if (app.status === 'approved') return { ok: true, message: "Already approved" };

    // 2. Create Auth User
    const tempPassword = Math.random().toString(36).slice(-10);
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: app.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { full_name: app.name }
    });

    if (authError) throw authError;

    // 3. Assign Role
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: authUser.user.id, role: 'rider' });

    // 4. Create Rider Availability
    await supabaseAdmin
      .from("rider_availability")
      .insert({
        user_id: authUser.user.id,
        name: app.name,
        phone: app.phone,
        status: 'offline',
        is_online: false
      });

    // 5. Update application status
    await supabaseAdmin
      .from("rider_applications")
      .update({ status: 'approved' })
      .eq("id", data.id);

    return { 
      ok: true, 
      userId: authUser.user.id, 
      email: app.email,
      tempPassword 
    };
  });
