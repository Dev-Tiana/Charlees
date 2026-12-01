import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { PublicShell } from '@/components/public/PublicShell';
import { AvailabilityBar } from '@/components/public/AvailabilityBar';
import { MediaFrame } from '@/components/public/MediaFrame';
import { ExperienceMediaGallery } from '@/components/public/ExperienceMediaGallery';
import { HeroBackgroundVideo } from '@/components/public/HeroBackgroundVideo';
import { RooftopVideoPlayer } from '@/components/public/RooftopVideoPlayer';
import { RoomShowcaseAndBooking } from '@/components/public/RoomShowcaseAndBooking';
import {
  EditorialReveal,
  HeroEntrance,
} from '@/components/public/EditorialMotion';
import { HotelDataService } from '@/lib/services/hotel-data-service';
import { getLagosDateString, getLagosTomorrowDateString } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const today = getLagosDateString();
  const tomorrow = getLagosTomorrowDateString();

  const [categories, media, settings, facilities, initialAvailability] = await Promise.all([
    HotelDataService.getRoomCategories(),
    HotelDataService.getMediaAssets(true),
    HotelDataService.getHotelSettings(),
    HotelDataService.getFacilities(),
    HotelDataService.checkAvailability(today, tomorrow),
  ]);

  const heroPrimaryVideos = media
    .filter((m) => m.section_key === 'hero' && m.media_type === 'video')
    .sort((a, b) => a.sort_order - b.sort_order);
  const rooftopAsset = media.find((m) => m.section_key === 'rooftop') ?? null;
  const heroSequenceAssets = [
    ...heroPrimaryVideos,
    ...(rooftopAsset && rooftopAsset.media_type === 'video' ? [rooftopAsset] : []),
  ];
  const heroVideos =
    heroSequenceAssets.length > 0
      ? heroSequenceAssets.map((item) => ({
          src: item.public_url,
          poster: item.poster_url || '/media/hero/charlees-hotel-suites-tour-poster.jpg',
          title: item.title,
          objectPosition: item.object_position || 'center',
        }))
      : [
          {
            src: '/media/hero/charlees-hotel-suites-tour.mp4',
            poster: '/media/hero/charlees-hotel-suites-tour-poster.jpg',
            title: 'Charlees Hotel and Suites Property Walkthrough',
            objectPosition: 'center',
          },
        ];

  const featuredPropertyRoomAsset =
    media.find((m) => m.id === 'deluxe-media-04-bed-seating') ??
    media.find(
      (m) =>
        m.section_key === 'room_deluxe' &&
        m.media_type === 'image' &&
        m.is_published
    ) ??
    null;
  const poolAssets = media.filter((m) => m.section_key === 'pool');
  const diningAsset = media.find((m) => m.section_key === 'dining') ?? null;
  const riverEthiopeAssets = media.filter(
    (m) => m.section_key === 'exp_river_ethiope' || m.section_key === 'abraka'
  );
  const mccarthyBeachAssets = media.filter((m) => m.section_key === 'exp_mccarthy_beach');
  const abrakaTurfAssets = media.filter((m) => m.section_key === 'exp_abraka_turf');

  const poolFacility = facilities.find((f) => f.slug === 'swimming-pool');
  const rooftopFacility = facilities.find((f) => f.slug === 'rooftop-lounge');

  const roomMedia = media.filter(
    (m) => m.section_key.startsWith('room_') || Boolean(m.category_slug)
  );

  const onlinePaystackEnabled = Boolean(process.env.PAYSTACK_SECRET_KEY);
  const isDevelopmentMode = HotelDataService.isDevelopmentMockMode();

  return (
    <PublicShell>
      <main>
        {/* UNIFIED HERO SECTION WITH FULL BLEED HOTEL VIDEO SHOWCASE */}
        <section className="relative overflow-hidden bg-[#0D0D0E] text-[#FAF9F6]">
          <HeroBackgroundVideo videos={heroVideos} />

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8 pt-16 sm:pt-24 lg:pt-28 pb-16 sm:pb-20 min-h-[540px] sm:min-h-[600px] lg:min-h-[650px] flex flex-col justify-end">
            <div className="max-w-3xl space-y-6">
              <HeroEntrance delay={0}>
                <p className="text-xs uppercase tracking-[0.22em] text-[#F3D896] font-semibold [text-shadow:0_2px_12px_rgba(0,0,0,0.85),0_1px_3px_rgba(0,0,0,0.8)]">
                  Abraka Delta State Nigeria
                </p>
              </HeroEntrance>

              <HeroEntrance delay={0.08}>
                <h1 className="font-display text-[clamp(2.35rem,4.4vw,4.25rem)] leading-[1.06] font-normal tracking-tight text-[#FAF9F6] text-balance [text-shadow:0_3px_22px_rgba(0,0,0,0.78),0_1px_5px_rgba(0,0,0,0.72)]">
                  Welcome to Charlees Hotel and Suites in Abraka
                </h1>
              </HeroEntrance>

              <HeroEntrance delay={0.14}>
                <p className="text-base sm:text-lg leading-relaxed text-[#FAF9F6] max-w-xl [text-shadow:0_2px_16px_rgba(0,0,0,0.82),0_1px_4px_rgba(0,0,0,0.78)]">
                  Welcome to Charlees Hotel and Suites, your premier hotel destination located on Lawson Obi Street in Abraka. We offer comfortable accommodation for guests visiting Abraka for business, study, or leisure. Explore our rooms, check availability, and make direct reservations through our website.
                </p>
              </HeroEntrance>

              <HeroEntrance delay={0.2} className="pt-2">
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    href="/book"
                    className="inline-flex items-center gap-2.5 bg-[#D6B46A] text-[#0D0D0E] px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] whitespace-nowrap hover:bg-[#E2C581] shadow-[0_6px_22px_rgba(0,0,0,0.35)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B46A]"
                  >
                    <span>Book Your Stay</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="#rooms-booking"
                    className="inline-flex items-center gap-2 border border-[#FAF9F6]/75 bg-[#0D0D0E]/25 backdrop-blur-[2px] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#FAF9F6] [text-shadow:0_1px_8px_rgba(0,0,0,0.7)] whitespace-nowrap hover:border-[#D6B46A] hover:text-[#D6B46A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B46A]"
                  >
                    <span>Explore Rooms</span>
                  </Link>
                </div>

                <p className="mt-6 pr-16 sm:pr-28 flex items-start gap-2 text-xs text-[#FAF9F6] [text-shadow:0_2px_10px_rgba(0,0,0,0.85)]">
                  <MapPin className="w-3.5 h-3.5 mt-0.5 text-[#F3D896] shrink-0" aria-hidden="true" />
                  <span>{settings.hotel_profile.address}</span>
                </p>
              </HeroEntrance>
            </div>
          </div>
        </section>

        {/* AVAILABILITY STAY PLANNER */}
        <div className="bg-[#0D0D0E] border-t border-[#26231E]">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 py-8 sm:py-10">
            <AvailabilityBar categories={categories} />
          </div>
        </div>

        {/* HOTEL INTRODUCTION & PROPERTY OVERVIEW */}
        <section className="border-t border-[#E6E1D8] bg-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 py-20 sm:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <EditorialReveal className="lg:col-span-5">
                <MediaFrame
                  asset={featuredPropertyRoomAsset}
                  fallbackTitle="Deluxe Suite Interior and Lounge"
                  figureCode="Guest Accommodation"
                  aspectClass="aspect-[3/4]"
                />
              </EditorialReveal>

              <EditorialReveal delay={0.1} className="lg:col-span-7 lg:pl-8 space-y-6">
                <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
                  Hotel Accommodation in Abraka
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight text-[#171614] text-balance">
                  Designed for restful overnight stays and comfortable visits
                </h2>
                <div className="space-y-4 text-base leading-relaxed text-[#4A453E] max-w-2xl">
                  <p>
                    Charlees Hotel and Suites provides welcoming hotel accommodation situated behind O2 Arena on Lawson Obi Street in Abraka. Our property features clean, fully air conditioned rooms, professional housekeeping, and secure surroundings for all arriving guests.
                  </p>
                  <p>
                    Whether visiting Delta State University for academic functions, attending business meetings across Ethiope East, or taking a relaxing weekend holiday in Abraka, our front desk team ensures dependable service throughout your stay.
                  </p>
                </div>
                <div className="pt-2 flex flex-wrap items-center gap-6">
                  <Link
                    href="/about"
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#171614] border-b border-[#8C6822] pb-1 hover:text-[#8C6822] transition-colors"
                  >
                    <span>Read About Our Hotel</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/gallery"
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#5C574F] hover:text-[#8C6822] transition-colors"
                  >
                    <span>View Hotel Gallery</span>
                  </Link>
                </div>
              </EditorialReveal>
            </div>
          </div>
        </section>

        {/* ROOM ACCOMMODATION SHOWCASE AND DIRECT BOOKING */}
        <section id="rooms-booking" className="border-t border-[#E6E1D8] bg-[#FAF9F6]">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 py-20 sm:py-28">
            <EditorialReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 border-b border-[#E6E1D8] mb-10">
              <div className="space-y-3 max-w-2xl">
                <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
                  Rooms and Accommodation
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight text-[#171614] text-balance">
                  Choose your room category and reserve your stay online
                </h2>
              </div>
              <Link
                href="/rooms"
                className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-medium text-[#171614] hover:text-[#8C6822] whitespace-nowrap shrink-0"
              >
                <span>View All Rooms</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </EditorialReveal>

            <RoomShowcaseAndBooking
              categories={categories}
              media={roomMedia}
              initialToday={today}
              initialTomorrow={tomorrow}
              initialAvailability={initialAvailability}
              bankDetails={settings.hotel_profile}
              onlinePaystackEnabled={onlinePaystackEnabled}
              advanceDaysRequired={settings.cancellation_policy.advanceDaysRequired}
              sameDayWindowMinutes={settings.cancellation_policy.sameDayWindowMinutes}
              expandAllOnMount={true}
              isDevelopmentMode={isDevelopmentMode}
            />
          </div>
        </section>

        {/* HOTEL FACILITY: SWIMMING POOL */}
        <section className="bg-[#0D0D0E] text-[#FAF9F6] border-t border-[#26231E]">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 py-20 sm:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <EditorialReveal className="lg:col-span-7">
                <ExperienceMediaGallery
                  title={poolFacility?.name || 'The Swimming Pool'}
                  subtitle="Hotel Facility · Swimming Pool"
                  assets={poolAssets}
                  aspectClass="aspect-[4/5]"
                  maxWidthClass="max-w-2xl lg:mx-0"
                  tone="dark"
                />
              </EditorialReveal>

              <EditorialReveal delay={0.1} className="lg:col-span-5 space-y-5">
                <p className="text-xs uppercase tracking-[0.22em] text-[#D6B46A]">
                  Hotel Recreation
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight text-[#FAF9F6] text-balance">
                  {poolFacility?.name || 'The Swimming Pool'}
                </h2>
                {poolFacility?.operating_hours ? (
                  <p className="text-xs font-mono-tabular uppercase tracking-[0.16em] text-[#D6B46A]">
                    {poolFacility.operating_hours}
                  </p>
                ) : null}
                <p className="text-base leading-relaxed text-[#B5AFA4]">
                  {poolFacility?.summary ||
                    'Located within the private courtyard of the hotel, our outdoor swimming pool provides resident guests with fresh water, comfortable seating, and a relaxing environment during your stay.'}
                </p>
                <p className="text-xs text-[#9E978B]">
                  Complimentary access for registered hotel guests. Fresh pool towels are available upon request at front desk reception.
                </p>
                <div className="pt-2">
                  <Link
                    href="/facilities"
                    className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#D6B46A] hover:text-white transition-colors"
                  >
                    <span>View Swimming Pool Details</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </EditorialReveal>
            </div>
          </div>
        </section>

        {/* HOTEL FACILITY: ROOFTOP LOUNGE */}
        <section className="bg-[#141311] text-[#FAF9F6] border-t border-[#26231E]">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 py-20 sm:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <EditorialReveal className="lg:col-span-5 space-y-5 order-2 lg:order-1">
                <p className="text-xs uppercase tracking-[0.22em] text-[#D6B46A]">
                  Evening Leisure
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight text-[#FAF9F6] text-balance">
                  {rooftopFacility?.name || 'The Rooftop Lounge'}
                </h2>
                {rooftopFacility?.operating_hours ? (
                  <p className="text-xs font-mono-tabular uppercase tracking-[0.16em] text-[#D6B46A]">
                    {rooftopFacility.operating_hours}
                  </p>
                ) : null}
                <p className="text-base leading-relaxed text-[#B5AFA4]">
                  {rooftopFacility?.summary ||
                    'Elevated above Lawson Obi Street, our rooftop terrace offers an open air space to enjoy evening breezes and views across Abraka. Guests can relax with beverages and light refreshments in a comfortable setting.'}
                </p>
                <div className="pt-2">
                  <Link
                    href="/facilities"
                    className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#D6B46A] hover:text-white transition-colors"
                  >
                    <span>Explore Rooftop Lounge</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </EditorialReveal>

              <EditorialReveal delay={0.1} className="lg:col-span-7 order-1 lg:order-2">
                <RooftopVideoPlayer
                  asset={rooftopAsset}
                  title={rooftopFacility?.name || 'The Rooftop Lounge'}
                  tone="dark"
                  maxWidthClass="max-w-lg lg:ml-auto lg:mr-0"
                />
              </EditorialReveal>
            </div>
          </div>
        </section>

        {/* HOTEL DINING & REFRESHMENTS */}
        {settings.hotel_profile.diningEnabled ? (
          <section className="border-t border-[#E6E1D8] bg-white">
            <div className="mx-auto max-w-7xl px-4 sm:px-8 py-16 sm:py-24">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <EditorialReveal className="lg:col-span-6 space-y-4">
                  <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
                    Dining and Refreshments
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#171614] text-balance">
                    On site dining at Charlees Hotel and Suites
                  </h2>
                  <p className="text-base leading-relaxed text-[#5C574F]">
                    {settings.hotel_profile.diningStatusNote}
                  </p>
                  <div className="pt-2">
                    <Link
                      href="/dining"
                      className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-medium text-[#171614] border-b border-[#8C6822] pb-1 hover:text-[#8C6822]"
                    >
                      <span>View Dining Information</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </EditorialReveal>

                <EditorialReveal delay={0.1} className="lg:col-span-6">
                  <MediaFrame
                    asset={diningAsset}
                    fallbackTitle="Dining and Refreshment Space"
                    figureCode="Hotel Dining Room"
                    aspectClass="aspect-[16/10]"
                  />
                </EditorialReveal>
              </div>
            </div>
          </section>
        ) : null}

        {/* ABRAKA EXPERIENCES SECTION */}
        <section className="border-t border-[#E6E1D8] bg-[#F2EFE9]">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 py-20 sm:py-28 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <EditorialReveal className="lg:col-span-5 space-y-5">
                <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
                  Local Attractions
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight text-[#171614] text-balance">
                  Exploring Abraka during your stay with us
                </h2>
                <p className="text-base leading-relaxed text-[#4A453E]">
                  Abraka offers beautiful natural attractions including the crystal clear waters of River Ethiope, McCarthy Beach, and the Abraka Turf and Country Club. Review our independent guides to explore local destinations around town.
                </p>
                <div className="pt-2">
                  <Link
                    href="/experiences"
                    className="inline-flex items-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] hover:bg-[#26231F] transition-colors"
                  >
                    <span>View All Experience Guides</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </EditorialReveal>

              <EditorialReveal delay={0.1} className="lg:col-span-7">
                <ExperienceMediaGallery
                  title="River Ethiope"
                  subtitle="Ethiope East Abraka"
                  assets={riverEthiopeAssets}
                  aspectClass="aspect-[4/5]"
                  maxWidthClass="max-w-2xl"
                />
              </EditorialReveal>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-[#D8D1C5]">
              <article className="bg-white border border-[#E6E1D8] p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#8C6822]">
                    River Ethiope ({riverEthiopeAssets.length} Visuals)
                  </p>
                  <h3 className="mt-1 font-display text-2xl text-[#171614]">River Ethiope</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#5C574F]">
                    Crystal clear spring fed inland waterway flowing through Abraka, offering peaceful riverside walks and canoe excursions.
                  </p>
                </div>
                <Link
                  href="/experiences/river-ethiope"
                  className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-[#171614] hover:text-[#8C6822]"
                >
                  <span>Open River Ethiope Guide</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </article>

              <article className="bg-white border border-[#E6E1D8] p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#8C6822]">
                    Gordon Resort Hotel Abraka
                  </p>
                  <h3 className="mt-1 font-display text-2xl text-[#171614]">McCarthy Beach</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#5C574F]">
                    Natural white sandy beach along the River Ethiope featuring swimming zones, boat rides, and outdoor recreation.
                    {mccarthyBeachAssets.length > 0 ? ` (${mccarthyBeachAssets.length} visuals)` : ''}
                  </p>
                </div>
                <Link
                  href="/experiences/mccarthy-beach"
                  className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-[#171614] hover:text-[#8C6822]"
                >
                  <span>Open McCarthy Beach Guide</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </article>

              <article className="bg-white border border-[#E6E1D8] p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#8C6822]">
                    Oria Abraka
                  </p>
                  <h3 className="mt-1 font-display text-2xl text-[#171614]">Abraka Turf and Country Club</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#5C574F]">
                    Spanning over 100 acres in Oria Abraka, this resort and club is renowned for polo tournaments, horseback riding, and nature trails.
                    {abrakaTurfAssets.length > 0 ? ` (${abrakaTurfAssets.length} visuals)` : ''}
                  </p>
                </div>
                <Link
                  href="/experiences/abraka-turf-and-country-club"
                  className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-[#171614] hover:text-[#8C6822]"
                >
                  <span>Open Abraka Turf Guide</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </article>
            </div>
          </div>
        </section>

        {/* LOCATION & RESERVATION ASSISTANCE */}
        <section className="border-t border-[#E6E1D8] bg-[#FAF9F6]">
          <div className="mx-auto max-w-7xl px-4 sm:px-8 py-20 sm:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-7 space-y-4">
                <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
                  Hotel Location &amp; Contact
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#171614] text-balance">
                  Visit Charlees Hotel and Suites in Abraka
                </h2>
                <p className="text-base leading-relaxed text-[#5C574F] max-w-xl">
                  Located at No. 2 Lawson Obi Street behind O2 Arena before Benin Junction in Abraka, Delta State. Our front desk is open daily to assist with guest inquiries and room reservations.
                </p>
                <div className="pt-4 flex flex-wrap gap-4">
                  <Link
                    href="/book"
                    className="inline-flex items-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] hover:bg-[#26231F]"
                  >
                    <span>Book a Room</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/find-booking"
                    className="inline-flex items-center gap-2 border border-[#D8D1C5] px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#171614] hover:border-[#8C6822]"
                  >
                    <span>Manage Booking</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5 border border-[#E6E1D8] bg-white p-6 sm:p-8 space-y-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C6822]">
                    Property Address
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#171614]">
                    {settings.hotel_profile.address}
                  </p>
                </div>
                <div className="border-t border-[#EFEAE0] pt-4">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C6822]">
                    Reservation Support
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#5C574F]">
                    Contact our front desk directly for group stays, long term visits, or arrival assistance along Lawson Obi Street.
                  </p>
                </div>
                <div className="border-t border-[#EFEAE0] pt-4 flex items-center justify-between text-xs uppercase tracking-[0.16em]">
                  <Link href="/contact" className="text-[#171614] hover:text-[#8C6822] font-medium">
                    Contact Us
                  </Link>
                  <Link href="/faq" className="text-[#171614] hover:text-[#8C6822] font-medium">
                    View FAQ
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
