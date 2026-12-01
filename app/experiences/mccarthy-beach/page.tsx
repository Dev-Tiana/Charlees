import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Compass,
  ExternalLink,
  Globe,
  Info,
  Mail,
  MapPin,
  Phone,
  Sun,
  Utensils,
  Waves,
} from 'lucide-react';
import { PublicShell } from '@/components/public/PublicShell';
import { ExperienceMediaGallery } from '@/components/public/ExperienceMediaGallery';
import { EditorialReveal } from '@/components/public/EditorialMotion';
import { HotelDataService } from '@/lib/services/hotel-data-service';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'McCarthy Beach (Gordon Resort Hotel) | Abraka, Delta State',
  description:
    'Explore McCarthy Beach at Gordon Resort Hotel along the Abraka Benin Highway in Delta State, featuring natural white sandy beachfront on River Ethiope, safe swimming zones, boat rides, beach volleyball, paintball, and riverside dining.',
  openGraph: {
    title: 'McCarthy Beach | Charlees Hotel & Suites Abraka Guide',
    description:
      'Independent visitor guide to McCarthy Beach at Gordon Resort Hotel in Abraka, Delta State: River Ethiope sandy beach, boat rides, picnics, beach sports, dining, and directions.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'McCarthy Beach | Abraka, Delta State',
    description:
      'Natural white sandy riverbank along River Ethiope at Gordon Resort Hotel in Abraka, Delta State, near Charlees Hotel & Suites.',
  },
};

export default async function McCarthyBeachPage() {
  const media = await HotelDataService.getMediaAssets(true);
  const beachAssets = media.filter((m) => m.section_key === 'exp_mccarthy_beach');

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'TouristAttraction',
      name: 'McCarthy Beach (Gordon Resort Hotel)',
      description:
        'Popular riverside beach and recreational resort destination along the River Ethiope in Abraka, Delta State, associated with Gordon Resort Hotel and known for white sandy riverbanks, marked swimming sections, boat rides, beach games, and outdoor hospitality.',
      url: 'https://gordonresorthotel.com/',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Abraka-Benin Highway (Urhuoka)',
        addressLocality: 'Abraka',
        addressRegion: 'Delta State',
        addressCountry: 'NG',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: '/',
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Experiences',
          item: '/experiences',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'McCarthy Beach',
          item: '/experiences/mccarthy-beach',
        },
      ],
    },
  ];

  const beachHighlights = [
    {
      icon: Building2,
      eyebrow: '01 · Identity & Resort Setting',
      title: 'McCarthy Beach at Gordon Resort Hotel',
      body: 'Locally and widely known across Delta State as McCarthy Beach, the beachfront forms part of the grounds of Gordon Resort Hotel — an expansive hospitality and recreational estate spanning over 65 hectares in the university town of Abraka.',
    },
    {
      icon: Waves,
      eyebrow: '02 · River Ethiope Shoreline',
      title: 'White Sandy Beach Along Clear Flowing Water',
      body: 'Positioned right beside the cool, fast-flowing, crystal-clear waters of the River Ethiope, McCarthy Beach pairs a natural white sandy riverbank with open green gardens and riverside shade.',
    },
    {
      icon: Compass,
      eyebrow: '03 · Water Activities',
      title: 'Designated Swimming Zones & Live Boat Rides',
      body: 'Guests visit the riverbank to swim within designated water sections marked with boundary indicators and safety signage distinguishing shallow areas from deeper river channels, as well as to take live boat rides along the River Ethiope.',
    },
    {
      icon: Sun,
      eyebrow: '04 · Picnics & Recreation',
      title: 'Beach Volleyball, Football & Paintball',
      body: 'A popular setting for weekend getaways, family picnics, student hangouts, and social gatherings, the grounds also offer outdoor recreational games including beach volleyball, football, and paintball.',
    },
    {
      icon: Utensils,
      eyebrow: '05 · Food & Refreshments',
      title: 'Beach Bar, Barbecue Spots & Dining',
      body: 'Visitors have access to a riverside beach bar, outdoor barbecue grills, a coffee bar, and on-site dining rooms serving freshly prepared Nigerian and continental dishes within the resort grounds.',
    },
    {
      icon: Building2,
      eyebrow: '06 · Independent Hospitality Facilities',
      title: 'Resort Pool, Event Spaces & Cottages',
      body: 'Alongside day-visit beach leisure, Gordon Resort Hotel independently operates its own resort swimming pool, conference and event rooms, and more than 90 guest rooms, suites, and cottages on site.',
    },
  ];

  return (
    <PublicShell>
      <main className="mx-auto max-w-7xl px-4 sm:px-8 py-12 sm:py-18 space-y-16">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* Breadcrumb & Back Navigation */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E1D8] pb-4">
          <ol className="flex flex-wrap items-center gap-2 text-xs text-[#6B6459]">
            <li>
              <Link href="/" className="hover:text-[#171614] transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/experiences" className="hover:text-[#171614] transition-colors">
                Experiences
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-[#171614] font-medium" aria-current="page">
              McCarthy Beach
            </li>
          </ol>

          <Link
            href="/experiences"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#5C574F] hover:text-[#171614] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>All Abraka Experiences</span>
          </Link>
        </nav>

        {/* Hero Introduction + Prominent Gallery Container */}
        <section className="space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
                Experience 02 · Riverside Sandy Beach · Gordon Resort Hotel
              </p>
              <h1 className="font-display text-4xl sm:text-6xl font-normal tracking-tight text-[#171614] text-balance">
                McCarthy Beach
              </h1>
              <p className="text-xs uppercase tracking-[0.16em] text-[#5C574F] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#8C6822] shrink-0" aria-hidden="true" />
                <span>Abraka Benin Highway (Urhuoka Corridor), Abraka, Delta State, Nigeria</span>
              </p>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <p className="text-base leading-relaxed text-[#4A453E]">
                One of Abraka&apos;s best-known riverside destinations, McCarthy Beach is situated within Gordon Resort Hotel along the crystal-clear River Ethiope, pairing white sandy riverbanks with boat excursions, outdoor sports, picnic lawns, and beachside refreshments.
              </p>
            </div>
          </div>

          {/* Dedicated Wide Gallery Stage */}
          <ExperienceMediaGallery
            title="McCarthy Beach"
            subtitle="Gordon Resort Hotel · Abraka"
            assets={beachAssets}
            sectionKey="exp_mccarthy_beach"
            aspectClass="aspect-[4/3] sm:aspect-[16/10]"
            maxWidthClass="max-w-none"
            fitMode="cover"
            enableLightbox
            emptyFallback={
              <div className="border border-[#E6E1D8] bg-white p-8 sm:p-14 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
                    Dedicated Destination Gallery · McCarthy Beach
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#171614] text-balance">
                    Authentic Destination Media Ready for Upload
                  </h2>
                  <p className="text-sm sm:text-base leading-relaxed text-[#5C574F]">
                    Verified photographs and videos of McCarthy Beach at Gordon Resort Hotel will appear in this dedicated gallery once published to the <strong>Experience · McCarthy Beach</strong> collection in the Media Library. No stock images or placeholder photography are substituted here.
                  </p>
                </div>
                <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#E6E1D8] pt-6 lg:pt-0 lg:pl-8 space-y-3 text-xs text-[#5C574F]">
                  <p className="uppercase tracking-[0.18em] text-[#8C6822] font-medium">
                    Verified Destination Highlights
                  </p>
                  <ul className="space-y-2 leading-relaxed">
                    <li>• White sandy beach set directly along the River Ethiope</li>
                    <li>• Designated shallow/deep swimming zones &amp; live boat rides</li>
                    <li>• Picnic lawns, beach volleyball, football &amp; paintball</li>
                    <li>• Beach bar, barbecue spots &amp; Nigerian/continental dining</li>
                  </ul>
                </div>
              </div>
            }
          />
        </section>

        {/* Detailed Editorial Sections */}
        <section aria-label="What Visitors Experience at McCarthy Beach" className="space-y-8">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
              Riverside Leisure &amp; Outdoor Recreation
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#171614]">
              River Ethiope Beachfront at Gordon Resort Hotel
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-[#5C574F]">
              McCarthy Beach stands apart from other riverside spots in Abraka as the recreational beachfront of Gordon Resort Hotel, welcoming day visitors, families, and groups to enjoy open sandbanks and clear inland spring water.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {beachHighlights.map((item, idx) => {
              const Icon = item.icon;
              return (
                <EditorialReveal key={item.title} delay={idx * 0.04}>
                  <article className="h-full border border-[#E6E1D8] bg-white p-7 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] uppercase tracking-[0.18em] text-[#8C6822]">
                        {item.eyebrow}
                      </span>
                      <Icon className="w-4 h-4 text-[#8C6822] shrink-0" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-2xl font-normal text-[#171614]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#4A453E]">{item.body}</p>
                  </article>
                </EditorialReveal>
              );
            })}
          </div>
        </section>

        {/* Visitor Information & Location / Directions */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 border-t border-[#E6E1D8] pt-14">
          <div className="lg:col-span-6 border border-[#E6E1D8] bg-white p-7 sm:p-9 space-y-5">
            <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
              Location &amp; Directions
            </p>
            <h2 className="font-display text-3xl font-normal text-[#171614]">
              Reaching McCarthy Beach Along Abraka Benin Road
            </h2>
            <div className="space-y-4 text-sm leading-relaxed text-[#4A453E]">
              <p>
                <strong>Published Corridor:</strong> Abraka Benin Highway (Benin Road, Urhuoka area, near the Delta State University Campus Three corridor), Abraka, Delta State, Nigeria.
              </p>
              <p>
                From Charlees Hotel &amp; Suites on No. 2 Lawson Obi Street (behind O2 Arena before Benin Junction), travelers join the Benin Abraka Road heading toward the Urhuoka / DELSU Campus Three stretch where Gordon Resort Hotel is situated. For air travelers arriving via Osubi Airport near Warri, Gordon Resort Hotel notes an approximate 30-minute road approach.
              </p>
              <p>
                Please note that McCarthy Beach is a distinct destination from Abraka Turf and Country Club in Oria; visitors should specify McCarthy Beach / Gordon Resort Hotel when arranging local transport.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 border border-[#E6E1D8] bg-[#F2EFE9] p-7 sm:p-9 space-y-5">
            <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
              Official Visitor Information
            </p>
            <h2 className="font-display text-3xl font-normal text-[#171614]">
              Confirming Access &amp; Resort Hours
            </h2>
            <ul className="space-y-3 text-sm text-[#4A453E]">
              <li className="flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-[#8C6822] mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Official Website:{' '}
                  <a
                    href="https://gordonresorthotel.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#171614] underline hover:text-[#8C6822]"
                  >
                    <span>gordonresorthotel.com</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#8C6822] mt-0.5 shrink-0" aria-hidden="true" />
                <span>Published Resort Line: +234 915 703 1699</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#8C6822] mt-0.5 shrink-0" aria-hidden="true" />
                <span>Published Email: info@gordonresorthotel.com</span>
              </li>
            </ul>
            <div className="border-t border-[#D8D1C5] pt-4 flex items-start gap-2.5 text-xs leading-relaxed text-[#5C574F]">
              <Info className="w-4 h-4 text-[#8C6822] mt-0.5 shrink-0" aria-hidden="true" />
              <p>
                <strong>Independent Destination Notice:</strong> McCarthy Beach and Gordon Resort Hotel operate independently of Charlees Hotel &amp; Suites. Day-visitor gate fees, boat ride rates, paintball or picnic bookings, and daily opening hours are managed by Gordon Resort Hotel and should be confirmed directly with the resort before your visit.
              </p>
            </div>
          </div>
        </section>

        {/* Internal Links Back to Charlees Hotel & Suites */}
        <section className="border border-[#E6E1D8] bg-white p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs uppercase tracking-[0.2em] text-[#8C6822]">
              Stay at Charlees Hotel &amp; Suites
            </p>
            <h2 className="font-display text-3xl font-normal text-[#171614]">
              Quiet Nights on Lawson Obi Street After the Beach
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              After spending the day along the sandy banks of McCarthy Beach, return to calm white courtyard rooms, poolside relaxation, and evening dining at Charlees Hotel &amp; Suites.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/book"
              className="inline-flex items-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.18em] hover:bg-[#26231F] transition-colors"
            >
              <span>Reserve Your Stay</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/experiences/river-ethiope"
              className="inline-flex items-center gap-2 border border-[#D8D1C5] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#171614] hover:border-[#8C6822] transition-colors"
            >
              <span>River Ethiope Guide</span>
            </Link>
            <Link
              href="/rooms"
              className="inline-flex items-center gap-2 border border-[#D8D1C5] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#171614] hover:border-[#8C6822] transition-colors"
            >
              <span>View Hotel Rooms</span>
            </Link>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
