import { createFileRoute } from "@tanstack/react-router";
import { absUrl } from "@/lib/seo-head";
import { ShieldCheck, Share2, ExternalLink, RefreshCw, AlertCircle } from "lucide-react";
import { GlassPanel } from "@/components/veggie/AccountShell";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";

export const Route = createFileRoute("/debug/social")({
  component: SocialDebugPage,
  head: () => ({
    meta: [
      { title: "Social Debugger · VeggieDoor" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function SocialDebugPage() {
  const currentUrl = typeof window !== "undefined" ? window.location.origin : "https://www.veggiedoor.com";
  const ogImage = absUrl("/og-image.png", "2026.1");

  const debugTools = [
    {
      name: "Facebook Sharing Debugger",
      url: `https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(currentUrl)}`,
      description: "Force Facebook to re-scrape your metadata and preview images.",
    },
    {
      name: "X (Twitter) Card Validator",
      url: "https://cards-dev.twitter.com/validator",
      description: "Note: Twitter now uses the main post composer for previews, but this legacy tool still helps check tags.",
    },
    {
      name: "LinkedIn Post Inspector",
      url: `https://www.linkedin.com/post-inspector/inspect/${encodeURIComponent(currentUrl)}`,
      description: "Identify issues with LinkedIn previews and clear cached images.",
    },
    {
      name: "OpenGraph.xyz",
      url: `https://www.opengraph.xyz/url/${encodeURIComponent(currentUrl)}`,
      description: "Preview how your site looks across all major social platforms at once.",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-20">
        <header className="mb-12 text-center">
          <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Share2 className="size-8" />
          </div>
          <h1 className="font-serif text-4xl font-normal tracking-tight text-foreground">
            Social Metadata Debugger
          </h1>
          <p className="mt-4 text-muted-foreground">
            Test and verify how VeggieDoor appears when shared on social media.
          </p>
        </header>

        <div className="grid gap-8">
          <GlassPanel className="p-8">
            <h2 className="flex items-center gap-2 font-serif text-2xl font-normal">
              <ShieldCheck className="size-5 text-primary" />
              Active OG Image
            </h2>
            <div className="mt-6 space-y-4">
              <div className="overflow-hidden rounded-2xl border border-border bg-muted">
                <img 
                  src={ogImage} 
                  alt="Current Open Graph Preview" 
                  className="aspect-[1200/630] w-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-background/50 p-4 border border-border/50">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Image URL (Cache-Busted)</p>
                  <code className="mt-1 block truncate text-xs font-mono text-primary">
                    {ogImage}
                  </code>
                </div>
                <a 
                  href={ogImage} 
                  target="_blank" 
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors"
                >
                  <ExternalLink className="size-3" />
                  View Original
                </a>
              </div>
            </div>
          </GlassPanel>

          <div className="grid gap-6 sm:grid-cols-2">
            {debugTools.map((tool) => (
              <GlassPanel key={tool.name} className="p-6">
                <h3 className="font-serif text-lg font-normal text-foreground">{tool.name}</h3>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  {tool.description}
                </p>
                <a 
                  href={tool.url} 
                  target="_blank" 
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline underline-offset-4"
                >
                  Open Tool <ExternalLink className="size-3" />
                </a>
              </GlassPanel>
            ))}
          </div>

          <GlassPanel className="border-primary/20 bg-primary/5 p-8">
            <div className="flex gap-4">
              <div className="shrink-0">
                <RefreshCw className="size-6 text-primary" />
              </div>
              <div>
                <h2 className="font-serif text-xl font-normal text-foreground">How to force a re-scrape</h2>
                <div className="mt-4 space-y-4 text-sm text-muted-foreground leading-relaxed">
                  <p>
                    Social platforms like Facebook and LinkedIn cache your metadata for up to 30 days. If you change your title, description, or OG image, you must manually tell them to fetch the new version.
                  </p>
                  <ol className="list-decimal list-inside space-y-2 ml-1">
                    <li>Copy your production URL (e.g., https://www.veggiedoor.com).</li>
                    <li>Open one of the debuggers above.</li>
                    <li>Paste your URL and click "Debug" or "Inspect".</li>
                    <li>Look for a "Scrape Again" or "Fetch New Content" button.</li>
                    <li>If the image still doesn't update, we've implemented <strong>cache-busting</strong> by appending <code>?v=2026.1</code> to our image URLs.</li>
                  </ol>
                </div>
              </div>
            </div>
          </GlassPanel>
        </div>
      </main>
      <Footer />
    </div>
  );
}
