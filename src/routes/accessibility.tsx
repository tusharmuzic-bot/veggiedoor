import { seoHead } from "@/lib/seo-head";
import { createFileRoute } from "@tanstack/react-router";
import { getLegalPage } from "@/lib/site-content.functions";
import { LegalPageView } from "@/components/veggie/LegalPageView";

export const Route = createFileRoute("/accessibility")({
  loader: () => getLegalPage({ data: { slug: "accessibility" } }),
  head: ({ loaderData }) => {
    const title = loaderData?.seo_title ?? loaderData?.title ?? "Accessibility — VeggieDoor";
    const description =
      loaderData?.seo_description ??
      loaderData?.summary ??
      "Our commitment to an accessible VeggieDoor experience for every customer.";
    return seoHead({ path: "/accessibility", title, description, type: "article" });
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
