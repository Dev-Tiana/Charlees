import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PublicShell } from '@/components/public/PublicShell';
import { MediaFrame } from '@/components/public/MediaFrame';
import { AboutHotelVideo } from '@/components/public/AboutHotelVideo';
import { HotelDataService } from '@/lib/services/hotel-data-service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About Charlees Hotel and Suites',
  description:
    'Learn about the hospitality philosophy rooms and Abraka location of Charlees Hotel and Suites in Delta State Nigeria.',
};

export default async function AboutPage() {
  const [settings, media] = await Promise.all([
    HotelDataService.getHotelSettings(),
    HotelDataService.getMediaAssets(true),
  ]);
  const exteriorAsset = media.find((m) => m.section_key === 'exterior') ?? null;

  return (
    <PublicShell>
      <main className="mx-auto max-w-7xl px-4 sm:px-8 py-14 sm:py-20">
        <div className="max-w-3xl space-y-5 pb-14">
          <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
            About Our Hotel
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-normal tracking-tight text-[#171614] text-balance">
            Comfortable hotel accommodation in the heart of Abraka
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-[#5C574F]">
            Charlees Hotel and Suites is located at No. 2 Lawson Obi Street behind O2 Arena before Benin Junction, providing guests with well maintained rooms, reliable hospitality, and quiet surroundings.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start border-t border-[#E6E1D8] pt-14">
          <div className="lg:col-span-6">
            <MediaFrame
              asset={exteriorAsset}
              fallbackTitle="Charlees Hotel Exterior Architecture"
              figureCode="Charlees Hotel and Suites Property"
              aspectClass="aspect-[4/3]"
            />
          </div>

          <div className="lg:col-span-6 space-y-6 text-base leading-relaxed text-[#4A453E]">
            <h2 className="font-display text-3xl text-[#171614]">
              Committed to dependable guest service
            </h2>
            <p>
              From our four distinct room categories to our attentive housekeeping and front desk team, Charlees Hotel and Suites focuses on what matters most to visitors arriving in Delta State. Guests enjoy clean rooms, secure premises, and open air spaces to unwind at our swimming pool and rooftop lounge.
            </p>
            <p>
              Our online booking system displays live room availability from physical inventory and applies clear reservation and cancellation policies anchored in West Africa Time.
            </p>

            <div className="border-t border-[#E6E1D8] pt-6 space-y-2 text-sm">
              <p className="font-medium text-[#171614]">Hotel Location</p>
              <p className="text-[#5C574F]">{settings.hotel_profile.address}</p>
            </div>

            <div className="pt-2">
              <Link
                href="/rooms"
                className="inline-flex items-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] hover:bg-[#26231F]"
              >
                <span>Explore Available Rooms</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <section className="border-t border-[#E6E1D8] mt-14 pt-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-4">
              <div className="w-full max-w-[420px] mx-auto lg:max-w-none">
                <AboutHotelVideo
                  src="/media/property/charlees-about-hotel-tour.mp4"
                  poster="/media/property/charlees-about-hotel-tour-poster.jpg"
                  title="Charlees Hotel and Suites Courtyard and Swimming Pool Video"
                />
              </div>
            </div>

            <div className="lg:col-span-8 space-y-5">
              <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822]">
                Hotel Walkthrough
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-[#171614] text-balance">
                Inside Charlees Hotel and Suites, Abraka
              </h2>
              <p className="text-base leading-relaxed text-[#4A453E]">
                Experience the private courtyard, outdoor swimming pool, shaded poolside seating, and evening atmosphere awaiting resident guests on Lawson Obi Street.
              </p>
              <div className="pt-2 flex flex-wrap gap-4">
                <Link
                  href="/book"
                  className="inline-flex items-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] hover:bg-[#26231F]"
                >
                  <span>Book Your Stay</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/facilities"
                  className="inline-flex items-center gap-2 border border-[#D8D1C5] px-6 py-3 text-xs font-medium uppercase tracking-[0.18em] text-[#171614] hover:border-[#8C6822]"
                >
                  <span>Explore Facilities</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
