import { PageShell, Prose } from "./PageShell";
import type { DbLegalPage } from "@/lib/site-content.functions";

export function LegalPageView({ page }: { page: DbLegalPage | null }) {
  if (!page) {
    return (
      <PageShell
        eyebrow="Not found"
        title="Page unavailable"
        description="This legal page hasn't been published yet."
      >
        <Prose>
          <p>Please check back later or contact support.</p>
        </Prose>
      </PageShell>
    );
  }
  return (
    <PageShell
      eyebrow={page.eyebrow ?? "Legal"}
      title={page.title}
      description={page.summary ?? ""}
    >
      <Prose>
        {page.body.split(/\n{2,}/).map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </Prose>
    </PageShell>
  );
}
