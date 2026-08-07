import * as React from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useDeferredValue } from "react";
import { 
  MagnifyingGlass, 
  X, 
  ShoppingBag, 
  User, 
  Package, 
  ArrowRight,
  Command as CommandIcon,
  ClockCounterClockwise,
  TrendUp
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";

export interface AdminSearchModalProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hotkey?: string | null;
}

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  type: 'order' | 'customer' | 'product';
  href: string;
  icon: React.ReactNode;
}

export function AdminSearchModal({
  open,
  onOpenChange,
  hotkey = "k",
}: AdminSearchModalProps) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId().replace(/:/g, "_");
  const navigate = useNavigate();

  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const actualOpen = isControlled ? open : internalOpen;

  const setOpen = useCallback(
    (value: boolean) => {
      if (!isControlled) setInternalOpen(value);
      onOpenChange?.(value);
    },
    [isControlled, onOpenChange]
  );

  // Keyboard shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hotkey && e.key.toLowerCase() === hotkey.toLowerCase() && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(!actualOpen);
      } else if (e.key === "Escape" && actualOpen) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hotkey, actualOpen, setOpen]);

  // Focus input on open
  useEffect(() => {
    if (actualOpen) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [actualOpen]);

  // Search query
  const { data: results = [], isLoading } = useQuery({
    queryKey: ["admin-global-search", deferredQuery],
    queryFn: async () => {
      if (!deferredQuery.trim() || deferredQuery.length < 2) return [];

      const q = deferredQuery.trim();
      
      // We search across 3 tables
      const [productsRes, customersRes, ordersRes] = await Promise.all([
        supabase.from("products").select("id, name, tagline, slug").ilike("name", `%${q}%`).limit(5),
        supabase.from("profiles").select("id, display_name, phone").or(`display_name.ilike.%${q}%,phone.ilike.%${q}%`).limit(5),
        supabase.from("orders").select("id, order_number, status, total, payment_status").or(`order_number.ilike.%${q}%,id.ilike.%${q}%`).limit(5),
      ]);

      const items: SearchResult[] = [];

      productsRes.data?.forEach(p => {
        items.push({
          id: p.id,
          title: p.name,
          subtitle: p.tagline || 'Fresh Produce',
          type: 'product',
          href: `/admin/products?search=${p.name}`,
          icon: <Package className="size-4" />
        });
      });

      customersRes.data?.forEach(c => {
        items.push({
          id: c.id,
          title: c.display_name || 'Anonymous Customer',
          subtitle: c.phone || 'No phone',
          type: 'customer',
          href: `/admin/customers?search=${c.display_name || c.phone}`,
          icon: <User className="size-4" />
        });
      });

      ordersRes.data?.forEach(o => {
        items.push({
          id: o.id,
          title: `Order #${o.order_number}`,
          subtitle: `${o.status.toUpperCase()} · ${o.payment_status?.toUpperCase() || 'UNPAID'} · ₹${o.total}`,
          type: 'order',
          href: `/admin/orders/${o.id}`,
          icon: <ShoppingBag className="size-4" />
        });
      });

      return items;
    },
    enabled: actualOpen && deferredQuery.length >= 2,
    staleTime: 1000 * 60,
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex(prev => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(prev => (results.length ? (prev - 1 + results.length) % results.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const activeItem = results[activeIndex];
      if (activeItem) {
        navigate({ to: activeItem.href as any });
        setOpen(false);
      }
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div 
      className={cn(
        "fixed inset-0 z-[100] flex items-start justify-center pt-[15vh] px-4 sm:px-6 transition-all duration-200",
        actualOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      )}
    >
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/40 backdrop-blur-sm" 
        onClick={() => setOpen(false)}
      />

      {/* Modal Content */}
      <div 
        className={cn(
          "relative w-full max-w-2xl bg-card border border-border/50 rounded-3xl shadow-2xl overflow-hidden transition-all duration-300",
          actualOpen ? "scale-100 translate-y-0" : "scale-95 translate-y-4"
        )}
      >
        <div className="flex items-center px-6 py-5 border-b border-border/50">
          <MagnifyingGlass className="size-5 text-muted-foreground mr-4" />
          <input
            ref={inputRef}
            className="flex-1 bg-transparent border-none outline-none text-lg font-medium placeholder:text-muted-foreground/50"
            placeholder="Search orders, products, customers..."
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
          />
          <div className="flex items-center gap-3">
            {isLoading && (
              <div className="size-4 border-2 border-primary/30 border-t-primary animate-spin rounded-full" />
            )}
            <kbd className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-muted border border-border/50 text-[10px] font-bold text-muted-foreground">
              <CommandIcon size={12} /> K
            </kbd>
            <button 
              onClick={() => setOpen(false)}
              className="p-1 hover:bg-muted rounded-full transition-colors"
            >
              <X className="size-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {query.length < 2 ? (
            <div className="px-3 py-10 text-center">
              <div className="inline-grid place-items-center size-12 rounded-2xl bg-primary/5 text-primary mb-4">
                <CommandIcon size={24} />
              </div>
              <h3 className="text-sm font-semibold mb-1">Quick Search</h3>
              <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                Type at least 2 characters to search across your entire store management system.
              </p>
              
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: "Orders", icon: ShoppingBag, color: "text-blue-500" },
                  { label: "Products", icon: Package, color: "text-emerald-500" },
                  { label: "Customers", icon: User, color: "text-amber-500" }
                ].map(item => (
                  <div key={item.label} className="flex flex-col items-center p-4 rounded-2xl bg-muted/30 border border-border/30">
                    <item.icon className={cn("size-6 mb-2", item.color)} />
                    <span className="text-[10px] font-bold uppercase tracking-wider">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-4">
              {/* Grouping results by type would be nice but a flat list is faster to navigate with arrows */}
              <div className="grid gap-1">
                {results.map((result, index) => (
                  <button
                    key={`${result.type}-${result.id}`}
                    onClick={() => {
                      navigate({ to: result.href as any });
                      setOpen(false);
                    }}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={cn(
                      "w-full flex items-center gap-4 p-3 rounded-2xl transition-all text-left",
                      activeIndex === index 
                        ? "bg-primary/10 translate-x-1 ring-1 ring-primary/20" 
                        : "hover:bg-muted/50"
                    )}
                  >
                    <div className={cn(
                      "grid size-10 place-items-center rounded-xl",
                      activeIndex === index ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    )}>
                      {result.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate">{result.title}</span>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 shrink-0">
                          {result.type}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{result.subtitle}</p>
                    </div>
                    {activeIndex === index && (
                      <ArrowRight className="size-4 text-primary animate-in fade-in slide-in-from-left-2 duration-300" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : !isLoading ? (
            <div className="px-3 py-10 text-center">
              <div className="inline-grid place-items-center size-12 rounded-2xl bg-rose-50 text-rose-500 mb-4">
                <MagnifyingGlass size={24} />
              </div>
              <h3 className="text-sm font-semibold mb-1">No results for "{query}"</h3>
              <p className="text-xs text-muted-foreground">
                We couldn't find any orders, products, or customers matching that search term.
              </p>
            </div>
          ) : (
            <div className="p-3 space-y-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 rounded-2xl bg-muted/50 animate-pulse" />
              ))}
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-6 py-3 bg-muted/30 border-t border-border/50 flex items-center justify-between text-[10px] text-muted-foreground font-bold uppercase tracking-wider">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded border border-border/50 bg-card">↑↓</kbd> Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded border border-border/50 bg-card">Enter</kbd> Select
            </span>
          </div>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded border border-border/50 bg-card">Esc</kbd> Close
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}