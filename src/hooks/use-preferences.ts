// Central user-preferences hook. Loads once from `user_preferences`, keeps
// a Query cache, and pushes changes back to Supabase. The theme, language,
// and font-scale side effects are applied to <html> in ThemeApplier below.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./use-auth";
import { useEffect } from "react";

export type UserPreferences = {
  language: string;
  currency: string;
  theme: "light" | "dark" | "system";
  font_size: "sm" | "md" | "lg" | "xl";
  reduced_motion: boolean;
  default_address_id: string | null;
  default_payment_method_id: string | null;
  delivery_preferences: Record<string, unknown>;
};

const DEFAULTS: UserPreferences = {
  language: "en",
  currency: "INR",
  theme: "system",
  font_size: "md",
  reduced_motion: false,
  default_address_id: null,
  default_payment_method_id: null,
  delivery_preferences: {},
};

export function useUserPreferences() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["user-preferences", user?.id ?? null],
    enabled: !!user?.id,
    queryFn: async (): Promise<UserPreferences> => {
      const { data } = await supabase
        .from("user_preferences")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (!data) {
        // Row is auto-created by trigger; upsert defensively.
        await supabase.from("user_preferences").upsert({ user_id: user!.id }).select();
        return DEFAULTS;
      }
      return {
        language: data.language ?? "en",
        currency: data.currency ?? "INR",
        theme: (data.theme as UserPreferences["theme"]) ?? "system",
        font_size: (data.font_size as UserPreferences["font_size"]) ?? "md",
        reduced_motion: !!data.reduced_motion,
        default_address_id: data.default_address_id,
        default_payment_method_id: data.default_payment_method_id,
        delivery_preferences: (data.delivery_preferences as Record<string, unknown>) ?? {},
      };
    },
    staleTime: 60_000,
  });

  const save = useMutation({
    mutationFn: async (patch: Partial<UserPreferences>) => {
      if (!user?.id) throw new Error("Not signed in");
      const { error } = await supabase
        .from("user_preferences")
        .upsert({ user_id: user.id, ...(patch as Record<string, unknown>) } as never, {
          onConflict: "user_id",
        });
      if (error) throw error;
    },
    onMutate: async (patch) => {
      const key = ["user-preferences", user?.id ?? null];
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<UserPreferences>(key);
      if (prev) qc.setQueryData<UserPreferences>(key, { ...prev, ...patch });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["user-preferences", user?.id ?? null], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["user-preferences", user?.id ?? null] }),
  });

  return { prefs: q.data ?? DEFAULTS, isLoading: q.isLoading, save };
}

/** Applies theme, font-size, and language to <html>. Mount once in root. */
export function PreferencesApplier() {
  const { prefs } = useUserPreferences();
  useEffect(() => {
    const root = document.documentElement;
    // Theme
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved = prefs.theme === "system" ? (media.matches ? "dark" : "light") : prefs.theme;
      root.setAttribute("data-theme", resolved);
      root.classList.toggle("dark", resolved === "dark");
    };
    apply();
    if (prefs.theme === "system") {
      media.addEventListener("change", apply);
      return () => media.removeEventListener("change", apply);
    }
  }, [prefs.theme]);
  useEffect(() => {
    const scale = { sm: "0.9", md: "1", lg: "1.1", xl: "1.2" }[prefs.font_size] ?? "1";
    document.documentElement.style.setProperty("--user-font-scale", scale);
  }, [prefs.font_size]);
  useEffect(() => {
    document.documentElement.lang = prefs.language || "en";
  }, [prefs.language]);
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = prefs.reduced_motion ? "true" : "false";
  }, [prefs.reduced_motion]);
  return null;
}
