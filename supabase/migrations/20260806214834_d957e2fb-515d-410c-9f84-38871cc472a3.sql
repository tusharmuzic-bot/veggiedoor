-- Migration to update security documentation with Open Graph requirements
DO $$
BEGIN
    UPDATE public.site_content 
    SET value = '{
      "en": {
        "title": "Preview image (Open Graph)",
        "what_is_it": "Adds a preview image and description so the app link shows correctly when shared on WhatsApp, Twitter/X, LinkedIn, and other platforms.",
        "why_it_matters": "Visual previews significantly increase click-through rates and make your links look professional and trustworthy on social media.",
        "common_mistake": "Social platforms cache previews aggressively — use opengraph.xyz or Facebook''s Sharing Debugger to force a re-scrape after testing.",
        "best_practices": [
          "Use the Metadata API for standard tags",
          "Include compelling title and description",
          "Set OG image to 1200x630px, PNG or JPG",
          "Use absolute URLs for all image references",
          "Add twitter:card as summary_large_image",
          "Host images at a stable production domain"
        ],
        "quick_example": "Add Open Graph and Twitter Card meta tags to my Next.js app so that when the app link is shared, a preview image and description show up.\n\nRequirements:\n- Title: [YOUR APP NAME]\n- Description: [DESCRIPTION]\n- OG image: 1200x630px at /public/og-image.png\n- Absolute URLs only"
      },
      "hi": {
        "title": "पूर्वावलोकन छवि (Open Graph)",
        "what_is_it": "एक पूर्वावलोकन छवि और विवरण जोड़ता है ताकि व्हाट्सएप, ट्विटर, लिंक्डइन और अन्य प्लेटफार्मों पर साझा किए जाने पर ऐप लिंक सही ढंग से दिखाई दे।",
        "why_it_matters": "दृश्य पूर्वावलोकन क्लिक-थ्रू दरों में काफी वृद्धि करते हैं और आपके लिंक को सोशल मीडिया पर पेशेवर और भरोसेमंद बनाते हैं।",
        "common_mistake": "सोशल प्लेटफॉर्म पूर्वावलोकन को बहुत अधिक कैश करते हैं - परीक्षण के बाद री-स्क्रेप के लिए टूल का उपयोग करें।",
        "best_practices": [
          "मानक टैग के लिए मेटाडेटा API का उपयोग करें",
          "आकर्षक शीर्षक और विवरण शामिल करें",
          "OG छवि को 1200x630px पर सेट करें",
          "सभी छवि संदर्भों के लिए पूर्ण (absolute) URL का उपयोग करें",
          "twitter:card को summary_large_image के रूप में जोड़ें",
          "एक स्थिर उत्पादन डोमेन पर चित्र होस्ट करें"
        ],
        "quick_example": "मेरे ऐप में Open Graph और Twitter Card मेटा टैग जोड़ें ताकि साझा किए जाने पर एक पूर्वावलोकन छवि और विवरण दिखाई दे।"
      }
    }'::jsonb, 
    updated_at = now()
    WHERE key IN ('security_docs_session', 'security_docs_session_draft');
END $$;
