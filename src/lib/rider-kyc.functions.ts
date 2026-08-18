// Rider KYC + approval: rider-side submission, admin-side onboarding and review.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const DOC_TYPES = [
  "aadhaar",
  "pan",
  "driving_license",
  "vehicle_rc",
  "insurance",
  "bank_proof",
] as const;

export type RiderKycDoc = {
  id: string;
  rider_id: string;
  doc_type: (typeof DOC_TYPES)[number];
  doc_number: string | null;
  file_url: string | null;
  status: "pending" | "approved" | "rejected";
  reviewer_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
};

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId)
    .in("role", ["admin", "super_admin"])
    .maybeSingle();
  if (!data) throw new Error("Unauthorized");
}

/** Rider: my uploaded KYC documents. */
export const getMyKycDocuments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any)
      .from("rider_kyc_documents")
      .select("*")
      .eq("rider_id", context.userId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as RiderKycDoc[];
  });

/** Rider: submit or replace one document. Flips the rider to "submitted". */
export const submitKycDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        doc_type: z.enum(DOC_TYPES),
        doc_number: z.string().trim().min(4).max(40),
        file_url: z.string().trim().url().max(600).optional().or(z.literal("")),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await (context.supabase as any).from("rider_kyc_documents").upsert(
      {
        rider_id: context.userId,
        doc_type: data.doc_type,
        doc_number: data.doc_number,
        file_url: data.file_url || null,
        status: "pending",
        reviewer_notes: null,
        reviewed_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "rider_id,doc_type" },
    );
    if (error) throw error;

    await (context.supabase as any)
      .from("rider_availability")
      .update({ kyc_status: "submitted" })
      .eq("user_id", context.userId)
      .eq("kyc_status", "not_submitted");

    await context.supabase.from("rider_logs").insert({
      rider_id: context.userId,
      action: "kyc_document_submitted",
      metadata: { doc_type: data.doc_type },
    });

    return { ok: true };
  });

/** Admin: every rider with their KYC state and documents. */
export const adminListRiderKyc = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as any);

    const [{ data: riders, error: rErr }, { data: docs, error: dErr }] = await Promise.all([
      (context.supabase as any)
        .from("rider_availability")
        .select("user_id, name, phone, onboarding_completed, photo_url, kyc_status, kyc_notes, approved_at, updated_at")
        .order("updated_at", { ascending: false }),
      (context.supabase as any).from("rider_kyc_documents").select("*"),
    ]);
    if (rErr) throw rErr;
    if (dErr) throw dErr;

    const byRider = new Map<string, RiderKycDoc[]>();
    for (const d of (docs ?? []) as RiderKycDoc[]) {
      const list = byRider.get(d.rider_id) ?? [];
      list.push(d);
      byRider.set(d.rider_id, list);
    }

    return ((riders ?? []) as any[]).map((r) => ({
      ...r,
      documents: byRider.get(r.user_id) ?? [],
    }));
  });

/** Admin: record a document on a rider's behalf (CMS onboarding form). */
export const adminSaveRiderKycDoc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        riderId: z.string().uuid(),
        doc_type: z.enum(DOC_TYPES),
        doc_number: z.string().trim().min(4).max(40),
        file_url: z.string().trim().url().max(600).optional().or(z.literal("")),
        status: z.enum(["pending", "approved", "rejected"]).default("pending"),
        reviewer_notes: z.string().trim().max(500).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);

    const { error } = await (context.supabase as any).from("rider_kyc_documents").upsert(
      {
        rider_id: data.riderId,
        doc_type: data.doc_type,
        doc_number: data.doc_number,
        file_url: data.file_url || null,
        status: data.status,
        reviewer_notes: data.reviewer_notes || null,
        reviewed_by: context.userId,
        reviewed_at: data.status === "pending" ? null : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "rider_id,doc_type" },
    );
    if (error) throw error;

    await context.supabase.from("admin_activity_log").insert({
      action: "rider_kyc_document_saved",
      entity: "rider_kyc_documents",
      actor_id: context.userId,
      actor_email: context.claims?.email,
      metadata: { rider_id: data.riderId, doc_type: data.doc_type, status: data.status },
      route: "/admin/logistics",
    });

    return { ok: true };
  });

/** Admin: review a single document. */
export const adminReviewKycDoc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        docId: z.string().uuid(),
        status: z.enum(["approved", "rejected"]),
        reviewer_notes: z.string().trim().max(500).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);

    const { error } = await (context.supabase as any)
      .from("rider_kyc_documents")
      .update({
        status: data.status,
        reviewer_notes: data.reviewer_notes || null,
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.docId);
    if (error) throw error;
    return { ok: true };
  });

/** Admin: approve or reject the rider. Only approved riders can withdraw. */
export const adminSetRiderApproval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        riderId: z.string().uuid(),
        status: z.enum(["approved", "rejected", "submitted"]),
        notes: z.string().trim().max(500).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);

    const { error } = await (context.supabase as any)
      .from("rider_availability")
      .update({
        kyc_status: data.status,
        kyc_notes: data.notes || null,
        approved_at: data.status === "approved" ? new Date().toISOString() : null,
        approved_by: data.status === "approved" ? context.userId : null,
      })
      .eq("user_id", data.riderId);
    if (error) throw error;

    await context.supabase.from("rider_logs").insert({
      rider_id: data.riderId,
      action: `kyc_${data.status}`,
      metadata: { by: context.userId, notes: data.notes ?? null },
    });

    await context.supabase.from("admin_activity_log").insert({
      action: `rider_${data.status}`,
      entity: "rider_availability",
      actor_id: context.userId,
      actor_email: context.claims?.email,
      metadata: { rider_id: data.riderId, notes: data.notes ?? null },
      route: "/admin/logistics",
    });

    return { ok: true };
  });