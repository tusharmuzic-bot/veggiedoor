// Shared head-metadata builder so every public route emits a consistent set of
// title / description / Open Graph / Twitter tags plus a self-referencing
// canonical URL.
export const SITE_URL = (import.meta.env.VITE_SITE_URL || "https://www.veggiedoor.com").replace(/\/+$/, "");

export type SeoHeadInput = {
  /** Route path beginning with "/" (no domain). */
  path: string;
  title: string;
  description: string;
  /** Absolute or root-relative image URL used for social previews. */
  image?: string;
  type?: "website" | "article" | "product";
  robots?: string;
  /** Cache-busting version for social image (e.g. "2") */
  v?: string;
};

export function absUrl(pathOrUrl: string, version?: string): string {
  let url = /^https?:\/\//i.test(pathOrUrl)
    ? pathOrUrl
    : `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
  if (version) {
    url += (url.includes("?") ? "&" : "?") + `v=${version}`;
  }
  return url;
}

export function seoHead({
  path,
  title,
  description,
  image,
  type = "website",
  robots,
  v,
}: SeoHeadInput) {
  const url = absUrl(path);
  const meta: Array<Record<string, string>> = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: type },
    { property: "og:url", content: url },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];
  if (image) {
    const abs = absUrl(image, v || "2026.1"); // Use passed version or default cache-buster
    meta.push({ property: "og:image", content: abs });
    meta.push({ name: "twitter:image", content: abs });
  }
  if (robots) meta.push({ name: "robots", content: robots });
  return { meta, links: [{ rel: "canonical", href: url }] };
}

/** BreadcrumbList JSON-LD script entry for deep routes. */
/**
 * GroceryStore (LocalBusiness) JSON-LD for the Jammu delivery service.
 * Used on the homepage and the delivery-areas hub so search engines get an
 * explicit local-business signal with service area, hours and contact details.
 */
export function localBusinessLd(areaServed: Array<{ name: string; pincode: string }> = []) {
  return {
    type: "application/ld+json",
    children: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "GroceryStore",
      "@id": absUrl("/#localbusiness"),
      name: "VeggieDoor",
      alternateName: "Veggie Door",
      description:
        "Farm-to-home vegetable, fruit and grocery delivery service in Jammu with same-day delivery slots and live order tracking.",
      url: SITE_URL,
      telephone: "+91-8803793236",
      email: "help@veggiedoor.com",
      priceRange: "₹₹",
      currenciesAccepted: "INR",
      paymentAccepted: "Cash, UPI, Credit Card, Debit Card, Net Banking",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Rampura, Gandhi Nagar",
        addressLocality: "Jammu",
        addressRegion: "Jammu & Kashmir",
        postalCode: "180004",
        addressCountry: "IN",
      },
      geo: { "@type": "GeoCoordinates", latitude: 32.7266, longitude: 74.857 },
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
          ],
          opens: "05:30",
          closes: "21:00",
        },
      ],
      areaServed: [
        { "@type": "City", name: "Jammu" },
        ...areaServed.map((a) => ({
          "@type": "Place",
          name: `${a.name}, Jammu`,
          address: {
            "@type": "PostalAddress",
            addressLocality: "Jammu",
            addressRegion: "Jammu & Kashmir",
            postalCode: a.pincode,
            addressCountry: "IN",
          },
        })),
      ],
      hasDeliveryMethod: "http://purl.org/goodrelations/v1#DeliveryModeOwnFleet",
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer service",
        telephone: "+91-8803793236",
        email: "help@veggiedoor.com",
        areaServed: "IN",
        availableLanguage: ["en", "hi"],
      },
      sameAs: [
        "https://www.facebook.com/veggiedoor",
        "https://www.instagram.com/veggiedoor",
        "https://www.x.com/veggiedoor",
      ],
    }),
  };
}

export function breadcrumbLd(items: Array<{ name: string; path: string }>) {
  return {
    type: "application/ld+json",
    children: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        item: absUrl(item.path),
      })),
    }),
  };
}
