import { ReactNode } from 'react';
import { HotelDataService } from '@/lib/services/hotel-data-service';
import { INITIAL_HOTEL_SETTINGS } from '@/lib/db/seed-data';
import { SiteHeader } from '@/components/public/SiteHeader';
import { SiteFooter } from '@/components/public/SiteFooter';
import { AnalyticsTracker } from '@/components/public/AnalyticsTracker';
import { PublicLiveChatWidget } from '@/components/public/PublicLiveChatWidget';
import { MotionProvider } from '@/components/public/MotionProvider';

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.APP_URL ||
  'http://localhost:3000';

export async function PublicShell({ children }: { children: ReactNode }) {
  const [settings, media] = await Promise.all([
    HotelDataService.getHotelSettings().catch(() => structuredClone(INITIAL_HOTEL_SETTINGS)),
    HotelDataService.getMediaAssets(true),
  ]);

  const logoAsset = media.find((m) => m.section_key === 'logo') ?? null;

  const hotelJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Hotel',
    name: 'Charlees Hotel & Suites',
    description:
      'Hotel accommodation in Abraka, Delta State, Nigeria featuring Standard, Twin, Deluxe, and Luxury rooms alongside a swimming pool and rooftop space.',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'No. 2 Lawson Obi Street, behind O2 Arena, before Benin Junction',
      addressLocality: 'Abraka',
      addressRegion: 'Delta State',
      addressCountry: 'NG',
    },
    amenityFeature: [
      {
        '@type': 'LocationFeatureSpecification',
        name: 'Swimming Pool',
        value: true,
      },
      {
        '@type': 'LocationFeatureSpecification',
        name: 'Rooftop',
        value: true,
      },
    ],
    ...(settings.hotel_profile.phone
      ? { telephone: settings.hotel_profile.phone }
      : {}),
    email: settings.hotel_profile.email || 'reservations@charleeshotel.com',
    url: siteUrl,
  };

  return (
    <MotionProvider>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(hotelJsonLd) }}
      />
      <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#171614]">
        <SiteHeader logoAsset={logoAsset} />
        <div className="flex-1">{children}</div>
        <SiteFooter logoAsset={logoAsset} settings={settings} />
        <PublicLiveChatWidget />
        <AnalyticsTracker measurementId={settings.analytics.gaMeasurementId} />
      </div>
    </MotionProvider>
  );
}
