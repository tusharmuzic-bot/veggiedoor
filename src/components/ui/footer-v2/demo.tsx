import { Footer2 } from './index';
import { FaInstagram, FaFacebook, FaYoutube, FaLinkedin } from 'react-icons/fa6';
import { Logo } from '@/components/veggie/Logo';
import { Leaf } from 'lucide-react';

export default function Footer2Demo() {
  return (
    <Footer2
      logo={<Logo />}
      brandName="VeggieDoor"
      tagline="Real food, still warm from the field. Fresh vegetables, fruits, and herbs sourced direct from 40+ regional farms."
      socialText="Follow the Harvest"
      socialLinks={[
        {
          icon: <FaInstagram size={20} />,
          href: '#',
          label: 'Instagram',
        },
        {
          icon: <FaFacebook size={20} />,
          href: '#',
          label: 'Facebook',
        },
        {
          icon: <FaYoutube size={20} />,
          href: '#',
          label: 'YouTube',
        },
        {
          icon: <FaLinkedin size={20} />,
          href: '#',
          label: 'LinkedIn',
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
            { label: 'Sustainability', href: '/sustainability' },
          ],
        },
      ]}
      newsletterSubtitle="Freshness delivered."
      newsletterTitle="Join our Harvest Club"
      newsletterPlaceholder="Enter email for weekly picks"
      newsletterButtonText="Subscribe"
      copyright={`© ${new Date().getFullYear()} VeggieDoor. All rights reserved.`}
      floatingIcon={<Leaf className="text-primary" size={24} />}
    />
  );
}
