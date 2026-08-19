import { createFileRoute } from '@tanstack/react-router'
import { SITE_URL, absUrl } from '@/lib/seo-head'

export const Route = createFileRoute('/api/public/debug-seo')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const targetPath = url.searchParams.get('path') || '/'
        const targetUrl = absUrl(targetPath)
        
        // Fetch the page content to see rendered tags
        // In a real environment, we'd use fetch(targetUrl)
        // For this debug route, we'll return the expected metadata based on our logic
        
        const ogImageVersion = "2026.1"
        const defaultOgImage = "/og-image.png"
        const absOgImage = absUrl(defaultOgImage, ogImageVersion)

        const debugData = {
          targetPath,
          targetUrl,
          canonical: targetUrl,
          og: {
            title: "VeggieDoor — Fresh vegetables & fruits delivered",
            description: "Premium farm-to-home vegetables, fruits and herbs with same-day delivery and an AI nutrition assistant.",
            image: absOgImage,
            type: "website",
            url: targetUrl,
          },
          twitter: {
            card: "summary_large_image",
            title: "VeggieDoor — Fresh vegetables & fruits delivered",
            description: "Premium farm-to-home vegetables, fruits and herbs with same-day delivery and an AI nutrition assistant.",
            image: absOgImage,
          },
          checks: {
            siteUrlDefined: !!SITE_URL,
            ogImageAbsolute: absOgImage.startsWith('http'),
            versioned: absOgImage.includes('v='),
          }
        }

        return new Response(JSON.stringify(debugData, null, 2), {
          headers: { 'Content-Type': 'application/json' }
        })
      }
    }
  }
})
