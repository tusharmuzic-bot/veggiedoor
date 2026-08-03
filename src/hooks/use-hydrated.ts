import { useEffect, useState } from "react";

/**
 * Returns true only after the first client render. Use it to gate UI whose
 * initial state is populated by client-only sources (zustand-persist,
 * localStorage, cookies) so SSR HTML and the first client render agree.
 *
 * Prevents hydration mismatch warnings and the visible "empty basket" flash
 * before persisted state rehydrates on the client.
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
