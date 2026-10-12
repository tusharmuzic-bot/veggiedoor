// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("homepage critical resource delivery", () => {
  it("preloads the resolved CMS poster and only critical font weights", () => {
    const route = readFileSync(new URL("../routes/index.tsx", import.meta.url), "utf8");
    expect(route).toContain('resolveHeroPoster((bundle.settings.general ?? {}) as HeroSettings, "/", heroImage)');
    expect(route).toContain('as: "image", href: poster, fetchPriority: "high"');
    expect(route).toContain('href: displayFont, crossOrigin: "anonymous"');
    expect(route).toContain('href: bodyFont, crossOrigin: "anonymous"');
  });

  it("does not schedule video downloads until document load and cancels pending work", () => {
    const player = readFileSync(new URL("../components/veggie/HeroPlayer.tsx", import.meta.url), "utf8");
    expect(player).toContain('document.readyState === "complete"');
    expect(player).toContain('window.addEventListener("load", schedule, { once: true })');
    expect(player).toContain('window.removeEventListener("load", schedule)');
    expect(player).toContain('window.clearTimeout(timer)');
    expect(player).toContain('window.cancelIdleCallback?.(idle)');
  });
});