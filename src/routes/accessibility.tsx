import { createFileRoute } from "@tanstack/react-router";
import { getLegalPage } from "@/lib/site-content.functions";
import { LegalPageView } from "@/components/veggie/LegalPageView";

export const Route = createFileRoute("/accessibility")({
  loader: () => getLegalPage({ data: { slug: "accessibility" } }),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo_title ?? loaderData?.title ?? "Accessibility — VeggieDoor" },
      { name: "description", content: loaderData?.seo_description ?? loaderData?.summary ?? "" },
      { property: "og:title", content: loaderData?.seo_title ?? loaderData?.title ?? "Accessibility — VeggieDoor" },
      { property: "og:description", content: loaderData?.seo_description ?? loaderData?.summary ?? "" },
    ],
  }),
  component: LegalRouteComponent,
  errorComponent: ({ error }) => <div className="p-8 text-sm text-destructive">Failed to load page: {error.message}</div>,
  notFoundComponent: () => <LegalPageView page={null} />,
});

function LegalRouteComponent() {
  const page = Route.useLoaderData();
  return <LegalPageView page={page} />;
}
