import { Footer2 } from './index';
import { FaDiscord, FaGithub, FaLinkedin, FaXTwitter } from 'react-icons/fa6';
import { Logo } from '@/components/veggie/Logo';
import { Leaf } from 'lucide-react';

export default function Footer2Demo() {
  return (
    <Footer2
      logo={<Logo />}
      brandName="VeggieDoor"
      tagline="Real food, still warm from the field. Fresh vegetables, fruits, and herbs sourced direct from farms."
      socialText="Follow the Harvest"
      socialLinks={[
        {
          icon: <FaDiscord size={20} />,
          href: '#',
          label: 'Discord',
        },
        {
          icon: <FaXTwitter size={20} />,
          href: '#',
          label: 'X (Twitter)',
        },
        {
          icon: <FaLinkedin size={20} />,
          href: '#',
          label: 'LinkedIn',
        },
        {
          icon: <FaGithub size={20} />,
          href: '#',
          label: 'GitHub',
        },
      ]}
      linkGroups={[
        {
          title: 'Shop',
          links: [
            { label: 'All Products', href: '/shop' },
            { label: 'Leafy Greens', href: '/shop?category=leafy' },
            { label: 'Root Vegetables', href: '/shop?category=root' },
            { label: 'Fruits', href: '/shop?category=fruits' },
            { label: 'Essentials', href: '/shop?category=essentials' },
          ],
        },
        {
          title: 'Company',
          links: [
            { label: 'Our Story', href: '/about' },
            { label: 'Partner Farms', href: '/farms' },
            { label: 'Careers', href: '/careers' },
            { label: 'Press', href: '/press' },
          ],
        },
      ]}
      newsletterSubtitle="Freshness delivered."
      newsletterTitle="Join our Harvest Club"
      newsletterPlaceholder="Enter email for weekly picks"
      newsletterButtonText="Subscribe"
      copyright={`© ${new Date().getFullYear()} VeggieDoor Inc. All rights reserved.`}
      floatingIcon={<Leaf className="text-primary" size={24} />}
    />
  );
}
