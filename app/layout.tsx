import type { Metadata } from 'next';
import { IBM_Plex_Mono, Manrope, Playfair_Display } from 'next/font/google';
import './globals.css';
import { HotelDataService } from '@/lib/services/hotel-data-service';

const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.APP_URL ||
  'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Charlees Hotel and Suites Abraka Delta State',
    template: '%s | Charlees Hotel and Suites',
  },
  description:
    'Welcome to Charlees Hotel and Suites in Abraka Delta State Nigeria. Explore our rooms and suites, view live availability, and make direct reservations.',
  icons: {
    icon: '/media/property/charlees-official-logo.png',
    shortcut: '/media/property/charlees-official-logo.png',
    apple: '/media/property/charlees-official-logo.png',
  },
  openGraph: {
    title: 'Charlees Hotel and Suites Abraka Delta State',
    description:
      'Welcome to Charlees Hotel and Suites in Abraka Delta State Nigeria. Explore our rooms and suites, view live availability, and make direct reservations.',
    type: 'website',
    locale: 'en_NG',
    siteName: 'Charlees Hotel and Suites',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Charlees Hotel and Suites Abraka Delta State',
    description:
      'Book your stay at Charlees Hotel and Suites located on Lawson Obi Street in Abraka Delta State Nigeria.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await HotelDataService.getHotelSettings();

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
    <html
      lang="en"
      className={`${playfairDisplay.variable} ${manrope.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen bg-[#FAF9F6] text-[#171614] font-sans antialiased" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(hotelJsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}


