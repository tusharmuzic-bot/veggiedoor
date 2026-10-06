import { seoHead } from "@/lib/seo-head";
import { createFileRoute } from "@tanstack/react-router";
import { getLegalPage } from "@/lib/site-content.functions";
import { LegalPageView } from "@/components/veggie/LegalPageView";

export const Route = createFileRoute("/cookies")({
  loader: () => getLegalPage({ data: { slug: "cookies" } }),
  head: ({ loaderData }) => {
    const title = loaderData?.seo_title ?? loaderData?.title ?? "Cookies — VeggieDoor";
    const description =
      loaderData?.seo_description ??
      loaderData?.summary ??
      "How VeggieDoor uses cookies and similar technologies across the site.";
    return seoHead({ path: "/cookies", title, description, type: "article" });
  },
  component: LegalRouteComponent,
  errorComponent: ({ error }) => (
    <div className="p-8 text-sm text-destructive">
      Failed to load page: {error instanceof Error ? error.message : String(error)}
    </div>
  ),
  notFoundComponent: () => <LegalPageView page={null} />,
});

function LegalRouteComponent() {
  const page = Route.useLoaderData();
  return <LegalPageView page={page} />;
}
