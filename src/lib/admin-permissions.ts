import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";

export type AppRole =
  | "customer"
  | "content_editor"
  | "customer_support"
  | "inventory_manager"
  | "order_manager"
  | "delivery_manager"
  | "marketing_manager"
  | "admin"
  | "super_admin"
  | "rider";

const roleCache = new Map<string, Promise<AppRole[]>>();

/** Section keys used by the admin sidebar + route guards. */
export type AdminSection =
  | "dashboard"
  | "products"
  | "categories"
  | "orders"
  | "customers"
  | "coupons"
  | "blog"
  | "recipes"
  | "videos"
  | "messages"
  | "media"
  | "seo"
  | "roles"
  | "settings"
  | "activity"
  | "homepage"
  | "import"
  | "diagnostics"
  | "notifications"
  | "sync"
  | "security" | "security_content"
  | "wishlist"
  | "errors"
  | "payments"
  | "payments_config"
  | "logistics"
  | "delivery_zones";

/**
 * Which roles may access each admin section. `admin` and `super_admin`
 * implicitly get all sections (see `canAccess`).
 */
export const SECTION_ROLES: Record<AdminSection, AppRole[]> = {
  dashboard: ["admin", "super_admin", "order_manager", "marketing_manager", "inventory_manager"],
  products: ["inventory_manager"],
  categories: ["inventory_manager"],
  orders: ["order_manager", "delivery_manager", "customer_support"],
  customers: ["customer_support", "marketing_manager"],
  coupons: ["marketing_manager"],
  blog: ["content_editor", "marketing_manager"],
  recipes: ["content_editor", "marketing_manager"],
  videos: ["content_editor", "marketing_manager"],
  messages: ["customer_support"],
  media: ["content_editor", "marketing_manager", "inventory_manager"],
  seo: ["marketing_manager"],
  import: ["inventory_manager"],
  notifications: ["marketing_manager"],
  roles: [], // super_admin only
  settings: [], // super_admin only
  activity: [], // admin + super_admin only
  diagnostics: [], // admin + super_admin only
  sync: [], // admin + super_admin only
  security: [], security_content: ["content_editor"], // admin + super_admin only
  homepage: ["content_editor", "marketing_manager"],
  wishlist: ["marketing_manager", "customer_support"],
  errors: [], // admin + super_admin only
  payments: ["order_manager"],
  payments_config: [], // admin + super_admin only
  logistics: ["delivery_manager", "order_manager"],
  delivery_zones: ["delivery_manager"],
};

export function canAccess(roles: AppRole[], section: AdminSection): boolean {
  if (roles.includes("super_admin")) return true;
  if (roles.includes("admin")) return true;
  return SECTION_ROLES[section].some((r) => roles.includes(r));
}

/** Fetch every role the current user holds. */
export async function fetchUserRoles(
  userId: string,
  client: SupabaseClient = supabase,
): Promise<AppRole[]> {
  const { data, error } = await client.from("user_roles").select("role").eq("user_id", userId);
  if (error || !data) return [];
  return data.map((r) => r.role as AppRole);
}

/** Reuse a user's role read across shared shells and preview controls. */
export function fetchCachedUserRoles(userId: string): Promise<AppRole[]> {
  const cached = roleCache.get(userId);
  if (cached) return cached;
  const request = fetchUserRoles(userId).catch((error: unknown) => {
    roleCache.delete(userId);
    throw error;
  });
  roleCache.set(userId, request);
  return request;
}

export function clearUserRoleCache(): void {
  roleCache.clear();
}

/** Fetch roles for route-level authorization. Permission/read failures must be surfaced, not treated as "not admin". */
export async function fetchUserRolesStrict(
  userId: string,
  client: SupabaseClient = supabase,
): Promise<AppRole[]> {
  const { data, error } = await client.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw new Error(`Unable to verify admin permissions: ${error.message}`);
  return (data ?? []).map((r) => r.role as AppRole);
}

/** True if the user has any admin-panel access at all. */
export function hasAdminAccess(roles: AppRole[]): boolean {
  if (roles.includes("super_admin") || roles.includes("admin")) return true;
  // Riders are NOT considered admins for the Admin Panel; they use /rider/*
  const filteredRoles = roles.filter(r => r !== 'rider');
  return (Object.keys(SECTION_ROLES) as AdminSection[]).some((s) => canAccess(filteredRoles, s));
}

/**
 * Sensitive admin actions gated separately from section access. A user may
 * see the Media library but not be allowed to delete assets; may see the
 * Import page but not commit rows; may see the Activity log but not roll
 * back changes. `admin` and `super_admin` implicitly get everything.
 */
export type AdminAction =
  | "audit.rollback"
  | "audit.export"
  | "media.delete"
  | "media.replace"
  | "import.commit"
  | "import.schedule";

const ACTION_ROLES: Record<AdminAction, AppRole[]> = {
  "audit.rollback": [], // admin + super_admin only
  "audit.export": [], // admin + super_admin only
  "media.delete": ["content_editor"],
  "media.replace": ["content_editor", "inventory_manager", "marketing_manager"],
  "import.commit": ["inventory_manager"],
  "import.schedule": ["inventory_manager"],
};

export function canPerform(roles: AppRole[], action: AdminAction): boolean {
  if (roles.includes("super_admin") || roles.includes("admin")) return true;
  return ACTION_ROLES[action].some((r) => roles.includes(r));
}
