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
  Sparkles,
  Trees,
  Trophy,
  Utensils,
} from 'lucide-react';
import { PublicShell } from '@/components/public/PublicShell';
import { ExperienceMediaGallery } from '@/components/public/ExperienceMediaGallery';
import { EditorialReveal } from '@/components/public/EditorialMotion';
import { HotelDataService } from '@/lib/services/hotel-data-service';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Abraka Turf and Country Club | Oria, Abraka, Delta State',
  description:
    'Discover Abraka Turf and Country Club at 9 Old Sapele Agbor Road, Oria, Abraka, Delta State, a 100-acre ecoresort and private country club famed for polo, equestrian riding, golf, tennis, dining, and River Ethiope nature trails.',
  openGraph: {
    title: 'Abraka Turf and Country Club | Charlees Hotel & Suites Local Guide',
    description:
      'Independent visitor guide to Abraka Turf and Country Club in Oria, Abraka, Delta State: polo & horseback riding, outdoor and indoor recreation, dining, events, and membership.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Abraka Turf and Country Club | Oria, Abraka, Delta State',
    description:
      'Explore polo, equestrian leisure, golf, tennis, dining, and 100 acres of Delta greenery at Abraka Turf and Country Club near Charlees Hotel & Suites.',
  },
};

export default async function AbrakaTurfCountryClubPage() {
  const media = await HotelDataService.getMediaAssets(true);
  const turfAssets = media.filter((m) => m.section_key === 'exp_abraka_turf');

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'TouristAttraction',
      name: 'Abraka Turf and Country Club',
      description:
        'Independent luxury eco-tourism resort and private country membership club spanning over 100 acres in Oria, Abraka, Delta State, known for polo tournaments, equestrian riding, outdoor and indoor sports, dining, and River Ethiope nature trails.',
      url: 'https://www.abrakaturf.com/',
      address: {
        '@type': 'PostalAddress',
        streetAddress: '9 Old Sapele-Agbor Road, Oria',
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
          name: 'Abraka Turf and Country Club',
          item: '/experiences/abraka-turf-and-country-club',
        },
      ],
    },
  ];

  const experienceHighlights = [
    {
      icon: Trophy,
      eyebrow: '01 · Equestrian & Polo Heritage',
      title: 'Polo Tournaments & Horseback Riding',
      body: 'Renowned across Nigeria as an equestrian leisure hub and host venue for international polo fixtures (including Easter polo gatherings), the club maintains stables and open polo pitches where visitors and members can arrange horseback riding and private polo instruction.',
    },
    {
      icon: Trees,
      eyebrow: '02 · Natural Landscape',
      title: 'Over 100 Acres Near River Ethiope',
      body: 'Set across more than 100 acres of manicured lawns, shaded gardens, and Delta greenery, the grounds harbor exotic birds, grazing horses, and a scenic nature walkway leading toward the crystal-clear River Ethiope.',
    },
    {
      icon: Compass,
      eyebrow: '03 · Outdoor Recreation',
      title: 'Golf, Tennis, Lake & Trail Activities',
      body: 'Outdoor leisure options documented on the estate span golf, lawn tennis, squash, beach volleyball, swimming pools, lake pedalo rides, canoeing, sport fishing, bird watching, and quiet nature walks.',
    },
    {
      icon: Sparkles,
      eyebrow: '04 · Indoor Leisure & Wellness',
      title: 'Clubhouse Games, Cinema & Spa',
      body: 'Inside the clubhouse and resort wings, guests can spend unhurried afternoons at the cozy cinema room, snooker and pool tables, table tennis, classic board games (chess, scrabble, monopoly), video games, curated art workshops, or spa sessions.',
    },
    {
      icon: Utensils,
      eyebrow: '05 · Dining, Lodging & Events',
      title: 'Fine Dining, Gazebo Evenings & Retreats',
      body: 'On-site dining pairs Nigerian and international plates with cocktails in indoor dining rooms, alfresco garden settings, and romantic gazebo setups. The independent estate also operates chalets, bungalows, and suites and hosts destination weddings, seminars, and corporate retreats.',
    },
    {
      icon: Building2,
      eyebrow: '06 · Private Membership',
      title: 'Purple, Gold & Corporate Tiers',
      body: 'Abraka Turf and Country Club operates an annual private membership program (valid for one year upon approval) across three tiers: Purple Membership for families, Gold Membership for individuals, and Corporate Membership for organizations. Contact the club directly for current membership dues and privileges.',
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
              Abraka Turf and Country Club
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
                Experience 03 · Equestrian Country Club &amp; Eco-Resort
              </p>
              <h1 className="font-display text-4xl sm:text-6xl font-normal tracking-tight text-[#171614] text-balance">
                Abraka Turf and Country Club
              </h1>
              <p className="text-xs uppercase tracking-[0.16em] text-[#5C574F] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#8C6822] shrink-0" aria-hidden="true" />
                <span>9 Old Sapele Agbor Road, Oria, Abraka, Delta State, Nigeria</span>
              </p>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <p className="text-base leading-relaxed text-[#4A453E]">
                An independent 100-acre ecotourism resort and private country membership club in Oria, Abraka, recognized across Delta State for equestrian leisure, Nigerian polo tournaments, landscaped gardens, and nature walkways leading toward the River Ethiope.
              </p>
            </div>
          </div>

          {/* Dedicated Wide Gallery Stage */}
          <ExperienceMediaGallery
            title="Abraka Turf and Country Club"
            subtitle="Oria, Abraka · Delta State"
            assets={turfAssets}
            sectionKey="exp_abraka_turf"
            aspectClass="aspect-[4/3] sm:aspect-[16/10]"
            maxWidthClass="max-w-none"
            fitMode="cover"
            enableLightbox
            emptyFallback={
              <div className="border border-[#E6E1D8] bg-white p-8 sm:p-14 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
                    Dedicated Destination Gallery · Abraka Turf and Country Club
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#171614] text-balance">
                    Authentic Destination Media Ready for Upload
                  </h2>
                  <p className="text-sm sm:text-base leading-relaxed text-[#5C574F]">
                    Verified photographs and videos of Abraka Turf and Country Club will display in this dedicated showcase as soon as they are published to the <strong>Experience · Abraka Turf and Country Club</strong> media collection. To preserve authenticity, no stock or AI-generated imagery is substituted here.
                  </p>
                </div>
                <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#E6E1D8] pt-6 lg:pt-0 lg:pl-8 space-y-3 text-xs text-[#5C574F]">
                  <p className="uppercase tracking-[0.18em] text-[#8C6822] font-medium">
                    Verified Destination Highlights
                  </p>
                  <ul className="space-y-2 leading-relaxed">
                    <li>• 100+ acres of lush Delta greenery in Oria, Abraka</li>
                    <li>• Polo tournaments, stables &amp; private riding instruction</li>
                    <li>• Golf, lawn tennis, squash, swimming pools &amp; lake pedalo rides</li>
                    <li>• Cinema room, snooker, table tennis, dining &amp; gazebo evenings</li>
                  </ul>
                </div>
              </div>
            }
          />
        </section>

        {/* Detailed Editorial Sections */}
        <section aria-label="What Visitors Experience at Abraka Turf and Country Club" className="space-y-8">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
              Inside the Country Club &amp; Grounds
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#171614]">
              Equestrian Heritage, Country Sports &amp; Eco-Leisure
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-[#5C574F]">
              Whether visiting for an afternoon of outdoor recreation, watching seasonal polo matches, or dining amid shaded gardens, Abraka Turf and Country Club offers a distinct pace of countryside hospitality in Oria.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {experienceHighlights.map((item, idx) => {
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
              Finding Oria and Old Sapele Agbor Road
            </h2>
            <div className="space-y-4 text-sm leading-relaxed text-[#4A453E]">
              <p>
                <strong>Published Address:</strong> 9 Old Sapele Agbor Road, Oria, Abraka, Delta State, Nigeria.
              </p>
              <p>
                From Charlees Hotel &amp; Suites on No. 2 Lawson Obi Street (behind O2 Arena before Benin Junction), motorists connect onto the Old Sapele Agbor Road corridor toward Oria in Abraka.
              </p>
              <p>
                Our front desk team at Charlees Hotel &amp; Suites can assist guests with local landmark directions or arranging trusted local transport when planning a day outing to Oria.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 border border-[#E6E1D8] bg-[#F2EFE9] p-7 sm:p-9 space-y-5">
            <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
              Official Visitor Information
            </p>
            <h2 className="font-display text-3xl font-normal text-[#171614]">
              Planning Your Visit Directly
            </h2>
            <ul className="space-y-3 text-sm text-[#4A453E]">
              <li className="flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-[#8C6822] mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Official Website:{' '}
                  <a
                    href="https://www.abrakaturf.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#171614] underline hover:text-[#8C6822]"
                  >
                    <span>www.abrakaturf.com</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#8C6822] mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Published Club Lines: +234 916 535 4663 · +234 802 384 1574 · +234 916 632 8225 · +234 703 366 2004
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#8C6822] mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Published Emails: info@abrakaturf.com · abrakaturfclub@gmail.com
                </span>
              </li>
            </ul>
            <div className="border-t border-[#D8D1C5] pt-4 flex items-start gap-2.5 text-xs leading-relaxed text-[#5C574F]">
              <Info className="w-4 h-4 text-[#8C6822] mt-0.5 shrink-0" aria-hidden="true" />
              <p>
                <strong>Independent Destination Notice:</strong> Abraka Turf and Country Club is an independent private club and resort; Charlees Hotel &amp; Suites does not own, operate, or represent the club. Opening hours, non-member day access rules, polo tournament schedules, activity fees, and membership rates should be confirmed directly with the club prior to your visit.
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
              Return to Quiet Rest Along Lawson Obi Street
            </h2>
            <p className="text-sm text-[#5C574F] leading-relaxed">
              Pair your Abraka day excursions with composed accommodation across our Standard, Twin, Deluxe, and Luxury rooms, private courtyard swimming pool, and rooftop lounge.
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
              href="/rooms"
              className="inline-flex items-center gap-2 border border-[#D8D1C5] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#171614] hover:border-[#8C6822] transition-colors"
            >
              <span>Explore Rooms</span>
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 border border-[#D8D1C5] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-[#171614] hover:border-[#8C6822] transition-colors"
            >
              <span>Hotel Directions</span>
            </Link>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
