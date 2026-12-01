import type { Metadata } from 'next';
import { PublicShell } from '@/components/public/PublicShell';
import { AvailabilityBar } from '@/components/public/AvailabilityBar';
import { RoomCardGrid } from '@/components/public/RoomCardGrid';
import { HotelDataService } from '@/lib/services/hotel-data-service';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Rooms and Accommodation',
  description:
    'Explore Standard, Twin, Deluxe, and Luxury rooms at Charlees Hotel and Suites in Abraka, Delta State.',
};

export default async function RoomsPage() {
  const [categories, media] = await Promise.all([
    HotelDataService.getRoomCategories(),
    HotelDataService.getMediaAssets(true),
  ]);

  const roomMedia = media.filter(
    (m) => m.section_key.startsWith('room_') || Boolean(m.category_slug)
  );

  return (
    <PublicShell>
      <main className="mx-auto max-w-7xl px-4 sm:px-8 py-14 sm:py-20">
        <div className="max-w-3xl space-y-4 pb-10">
          <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
            Accommodation in Abraka
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-normal tracking-tight text-[#171614] text-balance">
            Rooms and Suites at Charlees Hotel and Suites
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-[#5C574F]">
            Explore all four room categories below. Open any room page to inspect its gallery, full room facilities, live availability, and direct reservation options.
          </p>
        </div>

        <div className="mb-14">
          <AvailabilityBar categories={categories} />
        </div>

        <RoomCardGrid categories={categories} media={roomMedia} />
      </main>
    </PublicShell>
  );
}
