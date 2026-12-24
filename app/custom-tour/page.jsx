import CustomTourBuilder from '@/components/forms/CustomTourBuilder';
import { site } from '@/data/site';

export const metadata = {
  title: 'Plan a Custom Tour',
  description:
    'Design your own private Bhutan itinerary. Choose unlimited valleys, nights per stop, preferred DoT-certified hotels, and tour guide specialty. Our Thimphu team prepares a personal quote within 24 hours.',
  alternates: { canonical: '/custom-tour' },
  openGraph: {
    title: 'Plan a Custom Bhutan Tour — Yuevaan Bhutan Travels',
    description:
      'Build your bespoke Bhutan journey across Paro, Thimphu, Punakha, Bumthang, and beyond. Personal quote prepared by our Thimphu desk.',
    images: [{ url: `${site.url}/images/tigers-nest.jpg` }],
  },
};

export default function CustomTourPage() {
  return <CustomTourBuilder />;
}
