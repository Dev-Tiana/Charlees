import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { PublicShell } from '@/components/public/PublicShell';
import { RoomDetailClient } from '@/components/public/RoomDetailClient';
import { HotelDataService } from '@/lib/services/hotel-data-service';
import { formatNaira, getLagosDateString, getLagosTomorrowDateString } from '@/lib/timezone';
import { MediaAsset } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ROOM_SECTION_MAP: Record<string, MediaAsset['section_key']> = {
  'standard-room': 'room_standard',
  'twin-room': 'room_twin',
  'deluxe-room': 'room_deluxe',
  'luxury-room': 'room_luxury',
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await HotelDataService.getRoomCategoryBySlug(slug);
  if (!category) {
    return { title: 'Room Not Found' };
  }
  return {
    title: category.name,
    description: `${category.short_description} View photographs, facilities, availability, and direct booking rates for ${category.name} at Charlees Hotel and Suites in Abraka.`,
  };
}

export default async function RoomDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ book?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const category = await HotelDataService.getRoomCategoryBySlug(slug);
  if (!category) {
    notFound();
  }

  const today = getLagosDateString();
  const tomorrow = getLagosTomorrowDateString();

  const [media, allCategories, settings, availOutcome] = await Promise.all([
    HotelDataService.getMediaAssets(true),
    HotelDataService.getRoomCategories(),
    HotelDataService.getHotelSettings(),
    HotelDataService.checkAvailability(today, tomorrow)
      .then((data) => ({ data, error: '' }))
      .catch((err: unknown) => ({
        data: [] as Awaited<ReturnType<typeof HotelDataService.checkAvailability>>,
        error:
          err instanceof Error
            ? err.message
            : 'Live availability service could not be reached. Please try again shortly.',
      })),
  ]);
  const availabilityList = availOutcome.data;
  const initialAvailError = availOutcome.error;

  const sectionKey = ROOM_SECTION_MAP[category.slug];
  const roomAssets = media
    .filter(
      (item) =>
        item.is_published &&
        (item.section_key === sectionKey || item.category_slug === category.slug)
    )
    .sort((a, b) => {
      if (a.media_type !== b.media_type) {
        return a.media_type === 'video' ? -1 : 1;
      }
      return a.sort_order - b.sort_order;
    });

  const initialRoomAvailability =
    availabilityList.find((entry) => entry.category.slug === category.slug) ?? null;

  const otherCategories = allCategories.filter((c) => c.slug !== category.slug);
  const onlinePaystackEnabled = Boolean(process.env.PAYSTACK_SECRET_KEY);
  const isDevelopmentMode = HotelDataService.isDevelopmentMockMode();

  return (
    <PublicShell>
      <main className="mx-auto max-w-7xl px-4 sm:px-8 py-10 sm:py-16 space-y-16">
        <div>
          <Link
            href="/rooms"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#5C574F] hover:text-[#171614] mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to All Rooms</span>
          </Link>

          <RoomDetailClient
            category={category}
            roomAssets={roomAssets}
            initialToday={today}
            initialTomorrow={tomorrow}
            initialAvailability={initialRoomAvailability}
            initialAvailError={initialAvailError}
            bankDetails={settings.hotel_profile}
            onlinePaystackEnabled={onlinePaystackEnabled}
            advanceDaysRequired={settings.cancellation_policy.advanceDaysRequired}
            sameDayWindowMinutes={settings.cancellation_policy.sameDayWindowMinutes}
            initialOpenBooking={sp.book === '1'}
            isDevelopmentMode={isDevelopmentMode}
          />
        </div>

        {/* Explore Other Room Categories */}
        {otherCategories.length > 0 ? (
          <section
            aria-label="Other room categories"
            className="border-t border-[#E6E1D8] pt-12 space-y-6"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-[0.2em] text-[#8C6822]">
                  More Accommodation Options
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-normal text-[#171614]">
                  Compare Other Rooms at Charlees Hotel and Suites
                </h2>
              </div>
              <Link
                href="/rooms"
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] font-medium text-[#171614] hover:text-[#8C6822]"
              >
                <span>View All Rooms</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {otherCategories.map((other) => (
                <Link
                  key={other.id}
                  href={`/rooms/${other.slug}`}
                  className="group bg-white border border-[#E6E1D8] rounded-xl p-6 hover:border-[#D6B46A] hover:shadow-[0_10px_28px_rgba(23,22,20,0.06)] transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <h3 className="font-display text-2xl font-normal text-[#171614] group-hover:text-[#8C6822] transition-colors">
                      {other.name}
                    </h3>
                    <p className="font-mono-tabular text-sm font-semibold text-[#8C6822]">
                      {formatNaira(other.nightly_rate_ngn)} per night
                    </p>
                    <p className="text-xs leading-relaxed text-[#5C574F]">
                      {other.short_description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#171614] group-hover:text-[#8C6822]">
                    <span>View Room</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </PublicShell>
  );
}
