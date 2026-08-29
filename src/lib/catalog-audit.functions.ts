// Admin-only RPC wrappers around the catalogue integrity auditor.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const auditSchema = z
  .object({
    productId: z.string().uuid().optional(),
    activeOnly: z.boolean().optional(),
  })
  .optional();

export const auditCatalog = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => auditSchema.parse(data))
  .handler(async ({ data }) => {
    const { assertAdminRequest } = await import("./admin-guard.server");
    await assertAdminRequest();
    const { runCatalogAudit } = await import("./catalog-audit.server");
    return runCatalogAudit(data ?? {});
  });

/** Pre-publish gate for a single product. */
export const auditProductForPublish = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ productId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { assertAdminRequest } = await import("./admin-guard.server");
    await assertAdminRequest();
    const { runCatalogAudit } = await import("./catalog-audit.server");
    const report = await runCatalogAudit({ productId: data.productId });
    const blocking = report.issues.filter((i) => i.severity === "error");
    return { blocking, warnings: report.issues.filter((i) => i.severity === "warning") };
  });

/** Verify a freshly uploaded file: storage object + public URL consistency. */
export const verifyUploadedImage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ bucket: z.string().min(1), path: z.string().min(1), url: z.string().url() }).parse(data),
  )
  .handler(async ({ data }) => {
    const { assertAdminRequest } = await import("./admin-guard.server");
    await assertAdminRequest();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { auditImageRef } = await import("./catalog-audit.server");

    const dir = data.path.includes("/") ? data.path.slice(0, data.path.lastIndexOf("/")) : "";
    const file = data.path.slice(data.path.lastIndexOf("/") + 1);
    const { data: listed, error } = await supabaseAdmin.storage
      .from(data.bucket)
      .list(dir, { search: file, limit: 100 });
    const object = (listed ?? []).find((o) => o.name === file);
    if (error || !object) {
      return {
        ok: false,
        reason: "Upload did not land in storage — the file was not saved.",
        signedUrl: null as string | null,
      };
    }

    const issues = await auditImageRef(supabaseAdmin, {
      entity: "product",
      recordId: "upload",
      slug: "upload",
      name: file,
      field: "image_url",
      url: data.url,
    });
    if (issues.length === 0) return { ok: true, reason: null, signedUrl: null as string | null };

    // Public URL unreachable (private bucket / blocked policy): offer a signed
    // URL so the record still stores something that resolves.
    const { data: signed } = await supabaseAdmin.storage
      .from(data.bucket)
      .createSignedUrl(data.path, 60 * 60 * 24 * 365);
    return {
      ok: false,
      reason: issues[0].message,
      signedUrl: signed?.signedUrl ?? null,
    };
  });
