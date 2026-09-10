"use client";

import * as React from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useMotionPrefs } from "@/lib/motion-prefs";
import { createPortal } from "react-dom";
import {
  Buildings,
  ChatTeardropText,
  Checks,
  EnvelopeSimple,
  FileArrowDown,
  ListPlus,
  MagnifyingGlass,
  Plus,
  RadioButton,
  ShareFat,
  SlidersHorizontal,
  ClockCounterClockwise,
  Trash,
  ArrowUUpLeft,
  Users,
  TrendUp,
  Compass,
  X,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export interface SearchTag {
  label: string;
  icon?: React.ReactNode;
}

export interface SearchResultAction {
  icon: React.ReactNode;
  label?: string;
  onClick?: () => void;
}

export interface SearchResult {
  name: string;
  meta?: string;
  avatar?: string;
  href?: string;
  /** Category slug — used by in-modal category-filter chips to narrow results. */
  category?: string;
  actions?: SearchResultAction[];
}

export interface QuickAction {
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  onClick?: () => void;
}

export interface SearchFile {
  name: string;
  ext?: string;
  icon?: React.ReactNode;
  verified?: boolean;
  onShare?: () => void;
}

export interface RecentQuery {
  query: string;
  at?: number;
}

export interface CategoryFilter {
  label: string;
  slug: string;
  icon?: React.ReactNode;
}

export interface SearchModalProps {
  placeholder?: string;
  tags?: SearchTag[];
  results?: SearchResult[];
  quickActions?: QuickAction[];
  files?: SearchFile[];
  recent?: RecentQuery[];
  onSelectRecent?: (query: string) => void;
  onClearRecent?: () => void;
  onSubmitQuery?: (query: string) => void;
  /** Toggleable category chips shown above the result list. When provided,
   *  the legacy "I'm looking for..." tag row is replaced with these chips. */
  categoryFilters?: CategoryFilter[];
  /** Curated fallback results shown in the empty state as "closest matches". */
  fallbackResults?: SearchResult[];
  /** Trending queries rendered as clickable chips in the empty state. */
  trendingQueries?: string[];
  /** LocalStorage key used to persist the highlighted-item index across
   *  modal open/close cycles (and page reloads). Omit to disable. */
  persistHighlightKey?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  onSelectResult?: (result: SearchResult, index: number) => void;
  className?: string;
  modal?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  hotkey?: string | null;
  closeOnEscape?: boolean;
  overlayClassName?: string;
  isLoading?: boolean;
}

const ICON = "h-[18px] w-[18px] text-neutral-400 dark:text-neutral-500";

const DEFAULT_TAGS: SearchTag[] = [
  { label: "Reactions", icon: <RadioButton className="h-4 w-4" /> },
  { label: "People", icon: <Users className="h-4 w-4" /> },
  { label: "Companies", icon: <Buildings className="h-4 w-4" /> },
];

const DEFAULT_RESULTS: SearchResult[] = [
  {
    name: "Jason Woordheart",
    meta: "jason@dribbble.com",
    actions: [
      { icon: <ChatTeardropText className="h-4 w-4" />, label: "Message" },
      { icon: <ListPlus className="h-4 w-4" />, label: "Add to list" },
    ],
  },
  {
    name: "Rob Miller",
    meta: "rob@icloud.com",
    actions: [{ icon: <ListPlus className="h-4 w-4" />, label: "Add to list" }],
  },
  {
    name: "Hannah Steward",
    meta: "replied on thread",
    actions: [
      { icon: <EnvelopeSimple className="h-4 w-4" />, label: "Email" },
      { icon: <ListPlus className="h-4 w-4" />, label: "Add to list" },
    ],
  },
];

const DEFAULT_QUICK_ACTIONS: QuickAction[] = [
  { label: "Create new task", shortcut: "E" },
  { label: "Create note", shortcut: "S" },
  { label: "Add member", shortcut: "R" },
];

const DEFAULT_FILES: SearchFile[] = [{ name: "Invoice", ext: ".pdf", verified: true }];

// Escape RegExp metacharacters so user input can't break the highlight regex.
function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const parts = text.split(new RegExp(`(${escapeRegExp(q)})`, "ig"));
  const lower = q.toLowerCase();
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === lower ? (
          <mark
            key={i}
            className="rounded bg-emerald-200/70 px-0.5 text-neutral-900 dark:bg-emerald-500/30 dark:text-emerald-50"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

export function SearchModal({
  placeholder = "Search for action, people, instruments",
  tags = DEFAULT_TAGS,
  results = DEFAULT_RESULTS,
  quickActions = DEFAULT_QUICK_ACTIONS,
  files = DEFAULT_FILES,
  recent = [],
  onSelectRecent,
  onClearRecent,
  onSubmitQuery,
  categoryFilters,
  fallbackResults = [],
  trendingQueries = [],
  persistHighlightKey,
  defaultQuery = "",
  onQueryChange,
  onSelectResult,
  className,
  modal = false,
  open,
  defaultOpen = false,
  onOpenChange,
  hotkey = "k",
  closeOnEscape = true,
  overlayClassName,
  isLoading = false,
}: SearchModalProps) {
  const { reduce } = useMotionPrefs();
  const [query, setQuery] = useState(defaultQuery);
  const [activeTags, setActiveTags] = useState<SearchTag[]>(tags);
  const [activeCategories, setActiveCategories] = useState<Set<string>>(new Set());
  // Persisted across modal open/close (and reloads when persistHighlightKey is set)
  // so keyboard users pick back up on the row they last highlighted.
  const [activeIndex, setActiveIndex] = useState<number>(() => {
    if (typeof window === "undefined" || !persistHighlightKey) return 0;
    const raw = window.localStorage.getItem(persistHighlightKey);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  const lastQueryRef = useRef(defaultQuery);

  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listboxId = useId().replace(/:/g, "_");

  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [portalReady, setPortalReady] = useState(false);
  const actualOpen = isControlled ? open : internalOpen;

  const setOpen = useCallback(
    (value: boolean) => {
      if (!isControlled) setInternalOpen(value);
      onOpenChange?.(value);
    },
    [isControlled, onOpenChange],
  );

  const openRef = useRef(actualOpen);
  const setOpenRef = useRef(setOpen);
  useEffect(() => {
    openRef.current = actualOpen;
    setOpenRef.current = setOpen;
  });

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!modal || !actualOpen || typeof document === "undefined") return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [modal, actualOpen]);

  useEffect(() => {
    if (!modal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (hotkey && e.key.toLowerCase() === hotkey.toLowerCase() && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpenRef.current(!openRef.current);
      } else if (closeOnEscape && e.key === "Escape" && openRef.current) {
        setOpenRef.current(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal, hotkey, closeOnEscape]);

  useEffect(() => {
    if (modal && actualOpen) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [modal, actualOpen]);

  // Narrow the parent-supplied results with any active category chips.
  const filteredResults = useMemo(() => {
    if (activeCategories.size === 0) return results;
    return results.filter((r) => (r.category ? activeCategories.has(r.category) : false));
  }, [results, activeCategories]);

  const hasQuery = query.trim().length > 0;
  const showLoadingState = isLoading && hasQuery;
  const visibleResults = useMemo(
    () => (showLoadingState ? [] : filteredResults),
    [showLoadingState, filteredResults],
  );
  const showRecent = !hasQuery && recent.length > 0;
  const showEmptyState = hasQuery && !showLoadingState && filteredResults.length === 0;
  const emptyStateItems = useMemo(
    () => (showEmptyState ? fallbackResults : []),
    [showEmptyState, fallbackResults],
  );

  const toggleCategory = (slug: string) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };
  const clearCategories = () => setActiveCategories(new Set());

  // Flat, order-preserving list of every keyboard-navigable row. Keeping this
  // as a single indexed array is what makes ArrowUp/Down/Enter feel native
  // across the recent, results, quick-action, and file sections.
  type NavItem =
    | { kind: "recent"; index: number; run: () => void; id: string }
    | { kind: "result"; index: number; run: () => void; id: string }
    | { kind: "empty"; index: number; run: () => void; id: string }
    | { kind: "quick"; index: number; run: () => void; id: string }
    | { kind: "file"; index: number; run: () => void; id: string };

  const navItems: NavItem[] = useMemo(() => {
    const items: NavItem[] = [];
    if (showRecent) {
      recent.forEach((r, i) =>
        items.push({
          kind: "recent",
          index: i,
          id: `${listboxId}-recent-${i}`,
          run: () => onSelectRecent?.(r.query),
        }),
      );
    }
    visibleResults.forEach((r, i) =>
      items.push({
        kind: "result",
        index: i,
        id: `${listboxId}-result-${i}`,
        run: () => onSelectResult?.(r, i),
      }),
    );
    emptyStateItems.forEach((r, i) =>
      items.push({
        kind: "empty",
        index: i,
        id: `${listboxId}-empty-${i}`,
        run: () => onSelectResult?.(r, i),
      }),
    );
    quickActions.forEach((a, i) =>
      items.push({
        kind: "quick",
        index: i,
        id: `${listboxId}-quick-${i}`,
        run: () => a.onClick?.(),
      }),
    );
    files.forEach((f, i) =>
      items.push({
        kind: "file",
        index: i,
        id: `${listboxId}-file-${i}`,
        run: () => f.onShare?.(),
      }),
    );
    return items;
  }, [
    showRecent,
    recent,
    visibleResults,
    emptyStateItems,
    quickActions,
    files,
    listboxId,
    onSelectRecent,
    onSelectResult,
  ]);

  // Clamp the highlight whenever the underlying list length changes.
  useEffect(() => {
    setActiveIndex((prev) => {
      if (navItems.length === 0) return 0;
      if (prev >= navItems.length) return navItems.length - 1;
      return prev;
    });
  }, [navItems.length]);

  // Reset highlight to the top only on real query edits — not on the no-op
  // "same query, modal reopened" case. That's what keeps the highlight
  // resumable across open/close cycles.
  useEffect(() => {
    if (query !== lastQueryRef.current) {
      lastQueryRef.current = query;
      setActiveIndex(0);
    }
  }, [query]);

  // Persist highlight index so it survives full reloads too, not just re-opens.
  useEffect(() => {
    if (typeof window === "undefined" || !persistHighlightKey) return;
    try {
      window.localStorage.setItem(persistHighlightKey, String(activeIndex));
    } catch {
      /* storage unavailable — silent */
    }
  }, [activeIndex, persistHighlightKey]);

  const activeDescendantId = navItems[activeIndex]?.id;

  const handleQuery = (value: string) => {
    setQuery(value);
    onQueryChange?.(value);
  };

  const clearQuery = () => {
    handleQuery("");
    clearCategories();
    inputRef.current?.focus();
  };

  const removeTag = (index: number) => setActiveTags((prev) => prev.filter((_, i) => i !== index));

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (navItems.length) setActiveIndex((i) => (i + 1) % navItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (navItems.length) setActiveIndex((i) => (i - 1 + navItems.length) % navItems.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      if (navItems.length) setActiveIndex(navItems.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = navItems[activeIndex];
      if (item) {
        item.run();
      } else if (query.trim()) {
        onSubmitQuery?.(query.trim());
      }
    } else if (e.key === "Escape") {
      if (closeOnEscape && modal) {
        e.preventDefault();
        setOpen(false);
      }
    } else if (e.key === "Tab" && modal) {
      // Focus trap: keep the search input as the sole tab stop inside the modal.
      e.preventDefault();
      inputRef.current?.focus();
    }
  };

  const panel = (
    <div
      ref={panelRef}
      role={modal ? "dialog" : undefined}
      aria-modal={modal ? true : undefined}
      aria-label={modal ? "Search" : undefined}
      className={cn(
        "mx-auto w-full max-w-xl overflow-hidden rounded-2xl border transition-all",
        reduce ? "duration-150" : "duration-300",
        "border-black/[0.07] bg-white text-neutral-900 shadow-[0_20px_60px_-12px_rgba(0,0,0,0.35)]",
        "dark:border-white/[0.08] dark:bg-neutral-900 dark:text-white dark:shadow-[0_24px_70px_-16px_rgba(0,0,0,0.8)]",
        className,
      )}
    >
      <div className="flex items-center gap-1 border-b border-black/[0.06] px-4 py-3.5 dark:border-white/[0.06]">
        <MagnifyingGlass className={ICON} />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          value={query}
          onChange={(e) => handleQuery(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder={placeholder}
          aria-label="Search"
          role="combobox"
          aria-expanded={navItems.length > 0}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeDescendantId}
          className="min-w-0 flex-1 bg-transparent px-3 text-sm text-current outline-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
        />
        <div className="flex shrink-0 items-center gap-2.5">
          {query ? (
            <button
              type="button"
              onClick={clearQuery}
              aria-label="Clear search"
              title="Clear search"
              className="grid h-6 w-6 place-items-center rounded-full text-neutral-400 transition-colors hover:bg-black/[0.05] hover:text-neutral-700 dark:text-neutral-500 dark:hover:bg-white/[0.06] dark:hover:text-neutral-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {showLoadingState ? (
            <span
              role="status"
              aria-label="Searching"
              className="grid h-5 w-5 place-items-center rounded-full text-emerald-600 dark:text-emerald-300"
            >
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            </span>
          ) : null}
          <button
            type="button"
            aria-label="Filters"
            className="hidden sm:block text-neutral-400 transition-colors hover:text-neutral-700 dark:text-neutral-500 dark:hover:text-neutral-200"
          >
            <SlidersHorizontal className="h-[18px] w-[18px]" />
          </button>
          <kbd className="hidden sm:flex items-center gap-0.5 rounded-md border border-black/[0.06] bg-black/[0.03] px-1.5 py-0.5 font-sans text-[11px] font-medium text-neutral-400 dark:border-white/[0.08] dark:bg-white/[0.06] dark:text-neutral-500">
            <span className="text-[13px] leading-none">⌘</span>
            {modal && hotkey ? hotkey.toUpperCase() : "F"}
          </kbd>
        </div>
      </div>

      {categoryFilters && categoryFilters.length > 0 ? (
        <div
          role="group"
          aria-label="Filter by category"
          className="border-b border-black/[0.06] px-4 py-3 dark:border-white/[0.06]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] text-neutral-400 dark:text-neutral-500">
              Filter by category
              {activeCategories.size > 0 ? (
                <span className="ml-1.5 text-neutral-600 dark:text-neutral-300">
                  · {activeCategories.size}
                </span>
              ) : null}
            </span>
            {activeCategories.size > 0 ? (
              <button
                type="button"
                onClick={clearCategories}
                className="text-[12px] text-neutral-400 transition-colors hover:text-neutral-700 dark:text-neutral-500 dark:hover:text-neutral-200"
              >
                Reset
              </button>
            ) : null}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {categoryFilters.map((c) => {
              const isOn = activeCategories.has(c.slug);
              return (
                <button
                  key={c.slug}
                  type="button"
                  role="checkbox"
                  aria-checked={isOn}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    toggleCategory(c.slug);
                    inputRef.current?.focus();
                  }}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] ring-1 ring-inset transition-colors",
                    isOn
                      ? "bg-emerald-500/15 text-emerald-800 ring-emerald-500/30 dark:bg-emerald-400/15 dark:text-emerald-200 dark:ring-emerald-400/30"
                      : "bg-black/[0.03] text-neutral-600 ring-black/[0.05] hover:bg-black/[0.06] dark:bg-white/[0.04] dark:text-neutral-300 dark:ring-white/[0.06] dark:hover:bg-white/[0.07]",
                  )}
                >
                  {c.icon}
                  <span>{c.label}</span>
                  {isOn ? <X className="h-3 w-3 opacity-80" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : activeTags.length > 0 ? (
        <div className="border-b border-black/[0.06] px-4 py-3.5 dark:border-white/[0.06]">
          <span className="text-[13px] text-neutral-400 dark:text-neutral-500">
            I&apos;m looking for...
          </span>
          <div className="mt-3 flex flex-wrap gap-2">
            {activeTags.map((tag, i) => (
              <span
                key={`${tag.label}-${i}`}
                className="flex items-center gap-1.5 rounded-full bg-black/[0.04] py-1 pl-2.5 pr-2 text-[13px] ring-1 ring-inset ring-black/[0.04] dark:bg-white/[0.06] dark:ring-white/[0.06]"
              >
                {tag.icon}
                <span>{tag.label}</span>
                <button
                  type="button"
                  onClick={() => removeTag(i)}
                  aria-label={`Remove ${tag.label}`}
                  className="text-neutral-400 transition-colors hover:text-neutral-700 dark:text-neutral-500 dark:hover:text-neutral-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <ul id={listboxId} role="listbox" aria-label="Search suggestions" className="contents">
        {showRecent ? (
          <div className="border-b border-black/[0.06] dark:border-white/[0.06]">
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
              <p className="flex items-center gap-1.5 text-[13px] text-neutral-400 dark:text-neutral-500">
                <ClockCounterClockwise className="h-3.5 w-3.5" />
                Recent searches
                <span className="pl-1 text-neutral-600 dark:text-neutral-300">{recent.length}</span>
              </p>
              {onClearRecent ? (
                <button
                  type="button"
                  onClick={onClearRecent}
                  className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[12px] text-neutral-400 transition-colors hover:text-neutral-700 dark:text-neutral-500 dark:hover:text-neutral-200"
                >
                  <Trash className="h-3.5 w-3.5" />
                  Clear
                </button>
              ) : null}
            </div>
            <ul className="px-1.5 pb-1.5">
              {recent.map((r, i) => {
                const flatIdx = i; // recent occupies indices 0..recent.length-1
                const isActive = activeIndex === flatIdx;
                return (
                  <li key={`${r.query}-${i}`}>
                    <button
                      type="button"
                      id={`${listboxId}-recent-${i}`}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={() => onSelectRecent?.(r.query)}
                      className={cn(
                        "group relative flex w-full items-center rounded-lg px-2.5 py-2 text-left transition-colors",
                        isActive
                          ? "bg-black/[0.05] dark:bg-white/[0.06]"
                          : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
                      )}
                    >
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-black/[0.04] text-neutral-500 dark:bg-white/[0.06] dark:text-neutral-300">
                        <ArrowUUpLeft className="h-3.5 w-3.5" />
                      </span>
                      <span className="ml-2.5 truncate text-sm">{r.query}</span>
                      <span className="ml-auto text-[11px] text-neutral-400 dark:text-neutral-500">
                        Enter to run
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {showLoadingState ? (
          <div
            className="border-b border-black/[0.06] px-4 py-4 dark:border-white/[0.06]"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-200">
                <MagnifyingGlass className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
                  Searching the fresh market…
                </p>
                <div className="mt-2 space-y-2" aria-hidden="true">
                  <span className="block h-2.5 w-4/5 animate-pulse rounded-full bg-black/[0.07] dark:bg-white/[0.08]" />
                  <span className="block h-2.5 w-2/3 animate-pulse rounded-full bg-black/[0.05] dark:bg-white/[0.06]" />
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {visibleResults.length > 0 ? (
          <div className="border-b border-black/[0.06] dark:border-white/[0.06]">
            <p className="px-4 pt-3.5 pb-2 text-[13px] text-neutral-400 dark:text-neutral-500">
              {query.trim() ? "Matches" : "Suggestions"}&nbsp;&nbsp;
              <span className="text-neutral-600 dark:text-neutral-300">
                {visibleResults.length}
              </span>
            </p>
            <ul className="px-1.5 pb-1.5">
              {visibleResults.map((result, i) => {
                const flatIdx = (showRecent ? recent.length : 0) + i;
                const isActive = activeIndex === flatIdx;
                return (
                  <li key={`${result.name}-${i}`}>
                    <a
                      href={result.href ?? "#"}
                      id={`${listboxId}-result-${i}`}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectResult?.(result, i);
                      }}
                      className={cn(
                        "group relative flex items-center rounded-lg px-2.5 py-2 transition-colors",
                        isActive
                          ? "bg-black/[0.05] dark:bg-white/[0.06]"
                          : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
                      )}
                    >
                      {result.avatar ? (
                        <img
                          src={result.avatar}
                          alt=""
                          className="h-6 w-6 shrink-0 rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10"
                        />
                      ) : (
                        <span className="h-6 w-6 shrink-0 rounded-full bg-neutral-300 ring-1 ring-black/5 dark:bg-neutral-600 dark:ring-white/10" />
                      )}
                      <span className="ml-2.5 truncate text-sm">
                        <HighlightedText text={result.name} query={query} />
                        {result.meta ? (
                          <span className="pl-1.5 text-neutral-400 dark:text-neutral-500">
                            <HighlightedText text={result.meta} query={query} />
                          </span>
                        ) : null}
                      </span>
                      {result.actions && result.actions.length > 0 ? (
                        <span className="ml-auto flex items-center gap-2.5 pl-3 text-neutral-400 opacity-70 transition-opacity group-hover:opacity-100 dark:text-neutral-500">
                          {result.actions.map((action, ai) => (
                            <button
                              key={ai}
                              type="button"
                              aria-label={action.label}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                action.onClick?.();
                              }}
                              className="transition-colors hover:text-neutral-700 dark:hover:text-neutral-200"
                            >
                              {action.icon}
                            </button>
                          ))}
                        </span>
                      ) : null}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {quickActions.length > 0 ? (
          <div className="border-b border-black/[0.06] px-1.5 py-1.5 dark:border-white/[0.06]">
            <p className="px-2.5 pt-2 pb-1 text-[13px] text-neutral-400 dark:text-neutral-500">
              Quick actions
            </p>
            {quickActions.map((action, i) => {
              const flatIdx = (showRecent ? recent.length : 0) + visibleResults.length + i;
              const isActive = activeIndex === flatIdx;
              return (
                <button
                  key={`${action.label}-${i}`}
                  type="button"
                  id={`${listboxId}-quick-${i}`}
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setActiveIndex(flatIdx)}
                  onClick={action.onClick}
                  className={cn(
                    "relative flex w-full items-center rounded-lg px-2.5 py-2 text-left transition-colors",
                    isActive
                      ? "bg-black/[0.05] dark:bg-white/[0.06]"
                      : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
                  )}
                >
                  <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg bg-black/[0.04] text-neutral-500 dark:bg-white/[0.06] dark:text-neutral-300">
                    {action.icon ?? <Plus className="h-[15px] w-[15px]" />}
                  </span>
                  <span className="pl-3 text-sm">{action.label}</span>
                  {action.shortcut ? (
                    <kbd className="ml-auto flex h-[26px] w-[26px] items-center justify-center rounded-md bg-black/[0.04] font-sans text-[13px] text-neutral-500 ring-1 ring-inset ring-black/[0.04] dark:bg-white/[0.06] dark:text-neutral-300 dark:ring-white/[0.06]">
                      {action.shortcut}
                    </kbd>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {files.length > 0 ? (
          <div className="px-1.5 py-1.5">
            <p className="px-2.5 pt-2 pb-1 text-[13px] text-neutral-400 dark:text-neutral-500">
              Files&nbsp;&nbsp;
              <span className="text-neutral-600 dark:text-neutral-300">{files.length}</span>
            </p>
            {files.map((file, i) => {
              const flatIdx =
                (showRecent ? recent.length : 0) + visibleResults.length + quickActions.length + i;
              const isActive = activeIndex === flatIdx;
              return (
                <div
                  key={`${file.name}-${i}`}
                  id={`${listboxId}-file-${i}`}
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setActiveIndex(flatIdx)}
                  className={cn(
                    "group relative flex items-center rounded-lg px-2.5 py-2 transition-colors",
                    isActive
                      ? "bg-black/[0.05] dark:bg-white/[0.06]"
                      : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
                  )}
                >
                  <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg bg-black/[0.04] text-neutral-500 dark:bg-white/[0.06] dark:text-neutral-300">
                    {file.icon ?? <FileArrowDown className="h-[15px] w-[15px]" />}
                  </span>
                  <span className="flex items-center gap-1.5 pl-3 text-sm">
                    <span>
                      {file.name}
                      {file.ext ? (
                        <span className="text-neutral-400 dark:text-neutral-500">{file.ext}</span>
                      ) : null}
                    </span>
                    {file.verified ? <Checks className="h-4 w-4 text-emerald-500" /> : null}
                  </span>
                  <button
                    type="button"
                    onClick={file.onShare}
                    className="ml-auto flex items-center gap-1.5 text-sm text-neutral-400 opacity-80 transition-all hover:text-neutral-700 group-hover:opacity-100 dark:text-neutral-500 dark:hover:text-neutral-200"
                  >
                    <ShareFat weight="bold" className="h-4 w-4" />
                    <span>Share</span>
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}

        {showEmptyState ? (
          <div className="px-4 py-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/[0.04] text-neutral-500 dark:bg-white/[0.06] dark:text-neutral-300">
                <Compass className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-neutral-700 dark:text-neutral-200">
                  No matches for <span className="font-medium">&ldquo;{query}&rdquo;</span>
                  {activeCategories.size > 0 ? " with the selected categories" : ""}.
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-[12.5px]">
                  <button
                    type="button"
                    onClick={clearQuery}
                    className="inline-flex items-center gap-1 rounded-full bg-black/[0.05] px-2.5 py-1 text-neutral-700 ring-1 ring-inset ring-black/[0.05] transition-colors hover:bg-black/[0.08] dark:bg-white/[0.06] dark:text-neutral-200 dark:ring-white/[0.06] dark:hover:bg-white/[0.1]"
                  >
                    <X className="h-3 w-3" />
                    Clear query
                  </button>
                  {activeCategories.size > 0 ? (
                    <button
                      type="button"
                      onClick={clearCategories}
                      className="inline-flex items-center gap-1 rounded-full bg-black/[0.05] px-2.5 py-1 text-neutral-700 ring-1 ring-inset ring-black/[0.05] transition-colors hover:bg-black/[0.08] dark:bg-white/[0.06] dark:text-neutral-200 dark:ring-white/[0.06] dark:hover:bg-white/[0.1]"
                    >
                      Reset filters
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {fallbackResults.length > 0 ? (
              <div className="mt-4">
                <p className="px-1 pb-1 text-[12px] uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
                  Closest matches
                </p>
                <ul className="mt-1">
                  {fallbackResults.map((result, i) => {
                    const flatIdx = (showRecent ? recent.length : 0) + visibleResults.length + i;
                    const isActive = activeIndex === flatIdx;
                    return (
                      <li key={`empty-${result.name}-${i}`}>
                        <a
                          href={result.href ?? "#"}
                          id={`${listboxId}-empty-${i}`}
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveIndex(flatIdx)}
                          onClick={(e) => {
                            e.preventDefault();
                            onSelectResult?.(result, i);
                          }}
                          className={cn(
                            "group flex items-center rounded-lg px-2 py-2 transition-colors",
                            isActive
                              ? "bg-black/[0.05] dark:bg-white/[0.06]"
                              : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
                          )}
                        >
                          {result.avatar ? (
                            <img
                              src={result.avatar}
                              alt=""
                              className="h-6 w-6 shrink-0 rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10"
                            />
                          ) : (
                            <span className="h-6 w-6 shrink-0 rounded-full bg-neutral-300 ring-1 ring-black/5 dark:bg-neutral-600 dark:ring-white/10" />
                          )}
                          <span className="ml-2.5 truncate text-sm">
                            {result.name}
                            {result.meta ? (
                              <span className="pl-1.5 text-neutral-400 dark:text-neutral-500">
                                {result.meta}
                              </span>
                            ) : null}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            {trendingQueries.length > 0 ? (
              <div className="mt-4">
                <p className="flex items-center gap-1.5 px-1 pb-1 text-[12px] uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
                  <TrendUp className="h-3.5 w-3.5" />
                  Trending searches
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {trendingQueries.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleQuery(t)}
                      className="rounded-full bg-black/[0.03] px-2.5 py-1 text-[12.5px] text-neutral-700 ring-1 ring-inset ring-black/[0.05] transition-colors hover:bg-black/[0.06] dark:bg-white/[0.04] dark:text-neutral-200 dark:ring-white/[0.06] dark:hover:bg-white/[0.08]"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </ul>
    </div>
  );

  if (!modal) return panel;

  const overlay = (
    <div
      onClick={() => setOpen(false)}
      aria-hidden={!actualOpen}
      className={cn(
        "fixed inset-0 z-[9999] isolate flex items-start justify-center p-4 pt-[10vh] transition-opacity duration-300 ease-out sm:pt-[12vh]",
        actualOpen ? "opacity-100" : "pointer-events-none opacity-0",
        overlayClassName,
      )}
    >
      <div className="absolute inset-0 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/55" />
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "relative z-10 w-full max-w-xl transform-gpu transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
          actualOpen
            ? "translate-y-0 scale-100 opacity-100"
            : "-translate-y-3 scale-[0.96] opacity-0",
        )}
      >
        {panel}
      </div>
    </div>
  );

  if (!portalReady || typeof document === "undefined") return null;
  return createPortal(overlay, document.body);
}

export default SearchModal;
