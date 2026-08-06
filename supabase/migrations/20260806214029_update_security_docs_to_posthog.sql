UPDATE public.site_content 
SET value = '{
  "en": {
    "title": "Product analytics",
    "what_is_it": "Track user behavior and identify drop-off points in the onboarding funnel using industry-standard tools like PostHog. This helps identify where users are losing interest so we can optimize the first-time experience.",
    "why_it_matters": "Without analytics, you are flying blind. Understanding the exact step where users drop off allows for targeted improvements that directly increase conversion and retention.",
    "common_mistake": "Tracking too many vanity metrics instead of a focused onboarding funnel, or forgetting the mandatory cookie consent banner for GDPR compliance.",
    "best_practices": [
      "Install and initialize PostHog (or similar) with proper environment keys",
      "Track a clean funnel: Signup → First Action → Value Realized → Retention",
      "Set up funnel visualizations to calculate conversion rates between steps",
      "Implement a cookie consent banner before initializing tracking pixels",
      "Regularly review the biggest drop-off points in the Admin CMS"
    ],
    "quick_example": "posthog.capture(''onboarding_step_completed'', { step: 2, name: ''first_project_created'' });"
  },
  "hi": {
    "title": "उत्पाद विश्लेषण (Product Analytics)",
    "what_is_it": "PostHog जैसे उद्योग-मानक टूल का उपयोग करके ऑनबोर्डिंग फ़नल में उपयोगकर्ता के व्यवहार को ट्रैक करें और ड्रॉप-ऑफ बिंदुओं की पहचान करें।",
    "why_it_matters": "विश्लेषण के बिना, आप अंधेरे में उड़ रहे हैं। ड्रॉप-ऑफ के सटीक चरण को समझने से लक्षित सुधार करने में मदद मिलती है।",
    "common_mistake": "एक केंद्रित ऑनबोर्डिंग फ़नल के बजाय बहुत अधिक व्यर्थ मीट्रिक को ट्रैक करना, या GDPR अनुपालन के लिए कुकी सहमति बैनर को भूल जाना।",
    "best_practices": [
      "उचित वातावरण कुंजियों के साथ PostHog को इंस्टॉल और इनिशियलाइज़ करें",
      "एक साफ फ़नल ट्रैक करें: साइनअप → पहली कार्रवाई → मूल्य महसूस करना → प्रतिधारण",
      "फ़नल विज़ुअलाइज़ेशन सेट करें",
      "ट्रैकिंग पिक्सेल से पहले कुकी सहमति बैनर लागू करें",
      "एडमिन CMS में नियमित रूप से सबसे बड़े ड्रॉप-ऑफ बिंदुओं की समीक्षा करें"
    ],
    "quick_example": "posthog.capture(''onboarding_step_completed'', { step: 2, name: ''first_project_created'' });"
  }
}'::jsonb, 
updated_at = now()
WHERE key IN ('security_docs_session', 'security_docs_session_draft');
