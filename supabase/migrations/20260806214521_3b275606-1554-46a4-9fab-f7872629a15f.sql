-- Migration to update security documentation with Sitemap and Robots.txt requirements
DO $$
BEGIN
    UPDATE public.site_content 
    SET value = '{
      "en": {
        "title": "sitemap.xml + robots.txt",
        "what_is_it": "Without a sitemap, Google may never index your public pages — meaning people can''t find your app through search even if it exists.",
        "why_it_matters": "A sitemap acts as a roadmap for search engines, ensuring they discover every important page of your site. robots.txt guides them on what to crawl and what to ignore.",
        "common_mistake": "A sitemap existing doesn''t mean Google indexes it automatically — submit it once in Search Console, then Google crawls on its own schedule after that.",
        "best_practices": [
          "Use auto-generated sitemap support, not static files",
          "Include all public, indexable pages (homepage, pricing, shop, blog)",
          "Exclude auth-gated pages, admin routes, and API routes",
          "Set priority values: Homepage (1.0), Main pages (0.8), Content (0.6)",
          "Include lastmod dates pulling dynamically from CMS/database",
          "Add a robots.txt that references the sitemap location"
        ],
        "quick_example": "Add an auto-generated sitemap.xml to my Next.js app so Google can discover and index all my public pages.\n\nRequirements:\n- Use app/sitemap.ts support\n- Include public routes only\n- Set priorities 1.0 to 0.6\n- Include dynamic lastmod"
      },
      "hi": {
        "title": "sitemap.xml + robots.txt (साइटमैप और रोबोट)",
        "what_is_it": "साइटमैप के बिना, Google आपकी सार्वजनिक प्रविष्टियों को कभी भी अनुक्रमित (index) नहीं कर सकता है - जिसका अर्थ है कि लोग आपके ऐप को खोज के माध्यम से नहीं पा सकते हैं।",
        "why_it_matters": "खोज इंजन के लिए साइटमैप एक रोडमैप के रूप में कार्य करता है, यह सुनिश्चित करता है कि वे आपकी साइट के प्रत्येक महत्वपूर्ण पृष्ठ की खोज करें।",
        "common_mistake": "साइटमैप के अस्तित्व का मतलब यह नहीं है कि Google इसे स्वचालित रूप से अनुक्रमित करता है - इसे खोज कंसोल में सबमिट करें।",
        "best_practices": [
          "स्वचालित रूप से उत्पन्न साइटमैप समर्थन का उपयोग करें",
          "सभी सार्वजनिक, अनुक्रमित पृष्ठ शामिल करें",
          "प्रमाणीकरण-गेटेड पृष्ठों और एडमिन मार्गों को बाहर निकालें",
          "प्राथमिकता मान सेट करें: होमपेज (1.0), मुख्य पृष्ठ (0.8)",
          "CMS से गतिशील रूप से खींची गई lastmod तिथियां शामिल करें",
          "robots.txt जोड़ें जो साइटमैप स्थान को संदर्भित करता है"
        ],
        "quick_example": "मेरे ऐप में एक ऑटो-जेनरेटेड sitemap.xml जोड़ें ताकि Google मेरे सभी सार्वजनिक पृष्ठों को खोज सके और अनुक्रमित कर सके।"
      }
    }'::jsonb, 
    updated_at = now()
    WHERE key IN ('security_docs_session', 'security_docs_session_draft');
END $$;
