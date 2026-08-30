import * as React from 'react';
import { Footer2 } from './index';
import { FaInstagram, FaFacebook, FaYoutube, FaLinkedin, FaXTwitter } from 'react-icons/fa6';
import { Logo } from '@/components/veggie/Logo';
import { Leaf } from 'lucide-react';
import { useNavMenu, useSiteSettings } from "@/lib/use-site-bundle";
import { socialUrl, type SocialPlatform } from "@/lib/social-url";

export default function Footer2Demo() {
  const settings = useSiteSettings();
  const shopLinks = useNavMenu("footer_shop");
  const companyLinks = useNavMenu("footer_company");
  const supportLinks = useNavMenu("footer_support");
  const [isSubscribing, setIsSubscribing] = React.useState(false);
  const [subscribeStatus, setSubscribeStatus] = React.useState<
    { kind: "success" | "error"; message: string } | null
  >(null);

  const handleSubscribe = async (email: string) => {
    if (!email || isSubscribing) return;
    setIsSubscribing(true);
    setSubscribeStatus(null);
    try {
      const { subscribeToNewsletter } = await import("@/lib/newsletter.functions");
      await subscribeToNewsletter({ data: { email } });
      setSubscribeStatus({
        kind: "success",
        message: "Check your inbox to confirm your subscription.",
      });
    } catch (err) {
      setSubscribeStatus({
        kind: "error",
        message: "We couldn't subscribe that email. Please try again.",
      });
    } finally {
      setIsSubscribing(false);
    }
  };

  const socials = [
    {
      label: "Instagram",
      platform: "instagram" as SocialPlatform,
      icon: <FaInstagram size={20} />,
      raw: settings.instagram,
    },
    {
      label: "Facebook",
      platform: "facebook" as SocialPlatform,
      icon: <FaFacebook size={20} />,
      raw: settings.facebook,
    },
    {
      label: "X",
      platform: "twitter" as SocialPlatform,
      icon: <FaXTwitter size={20} />,
      raw: settings.x_twitter || settings.twitter,
    },
    {
      label: "YouTube",
      platform: "youtube" as SocialPlatform,
      icon: <FaYoutube size={20} />,
      raw: settings.youtube,
    },
    {
      label: "LinkedIn",
      platform: "linkedin" as SocialPlatform,
      icon: <FaLinkedin size={20} />,
      raw: settings.linkedin,
    },
  ]
    .map((s) => ({ label: s.label, icon: s.icon, href: socialUrl(s.platform, s.raw) }))
    .filter((s): s is { label: string; icon: any; href: string } => !!s.href);

  return (
    <Footer2
      logo={<Logo />}
      brandName={settings.brand_name || "VeggieDoor"}
      tagline={settings.footer_tagline || "Real food, still warm from the field. Fresh vegetables, fruits, and herbs sourced direct from 40+ regional farms."}
      socialText="Follow the Harvest"
      socialLinks={socials}
      linkGroups={[
        {
          title: 'Shop',
          links: shopLinks.length ? shopLinks : [
            { label: 'All Products', href: '/shop' },
            { label: 'Leafy Greens', href: '/shop?category=leafy' },
            { label: 'Root Vegetables', href: '/shop?category=root' },
            { label: 'Fruits', href: '/shop?category=fruits' },
            { label: 'Essentials', href: '/shop?category=essentials' },
          ],
        },
        {
          title: 'Company',
          links: companyLinks.length ? companyLinks : [
            { label: 'Our Story', href: '/about' },
            { label: 'Partner Farms', href: '/farms' },
            { label: 'Careers', href: '/careers' },
            { label: 'Sustainability', href: '/sustainability' },
          ],
        },
        {
          title: 'Support',
          links: supportLinks.length ? supportLinks : [
            { label: settings.support_email || 'help@veggiedoor.com', href: `mailto:${settings.support_email || 'help@veggiedoor.com'}` },
            { label: settings.support_phone || '+91 191 000 0000', href: `tel:${(settings.support_phone || '+91 191 000 0000').replace(/\s+/g, '')}` },
            { label: 'Contact Us', href: '/contact' },
            { label: 'Delivery Areas', href: '/delivery-areas' },
            { label: 'Privacy Policy', href: '/privacy' },
          ],
        },
      ]}
      newsletterSubtitle="Freshness delivered."
      newsletterTitle="Join our Harvest Club"
      newsletterPlaceholder="Enter email for weekly picks"
      newsletterButtonText="Subscribe"
      newsletterLoading={isSubscribing}
      newsletterStatus={subscribeStatus}
      onNewsletterSubscribe={handleSubscribe}
      copyright={settings.copyright || `© ${new Date().getFullYear()} ${settings.brand_name || "VeggieDoor"}. All rights reserved.`}
      floatingIcon={<Leaf className="text-primary" size={24} />}
    />
  );
}
