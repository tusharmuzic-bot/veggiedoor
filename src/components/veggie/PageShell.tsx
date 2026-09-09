import type { ReactNode } from "react";
import { Header } from "./Header";
import Footer2Demo from "@/components/ui/footer-v2/demo";

export function PageShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background relative">
      <Header />
      <main className="mx-auto w-full max-w-5xl px-4 pt-12 pb-16 sm:px-6">
        <header className="mb-12 text-center">
          {eyebrow && (
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
              {eyebrow}
            </div>
          )}
          <h1 className="mt-4 font-serif text-5xl md:text-6xl font-black tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              {description}
            </p>
          )}
        </header>
        <div className="space-y-10">{children}</div>
      </main>
      <Footer2Demo />
    </div>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-3xl border border-border/60 bg-card/60 backdrop-blur p-5 sm:p-8 md:p-12 shadow-[var(--shadow-card)] space-y-6 text-[15px] leading-relaxed text-foreground/85">
      {children}
    </div>
  );
}
