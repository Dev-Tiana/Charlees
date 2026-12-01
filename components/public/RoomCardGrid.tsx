'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { MediaAsset, RoomCategory } from '@/lib/types';
import { formatNaira } from '@/lib/timezone';
import { RoomMediaGallery } from '@/components/public/RoomMediaGallery';

interface RoomCardGridProps {
  categories: RoomCategory[];
  media: MediaAsset[];
}

const ROOM_SECTION_MAP: Record<string, MediaAsset['section_key']> = {
  'standard-room': 'room_standard',
  'twin-room': 'room_twin',
  'deluxe-room': 'room_deluxe',
  'luxury-room': 'room_luxury',
};

function selectOrderedRoomGallery(categorySlug: string, media: MediaAsset[]): MediaAsset[] {
  const sectionKey = ROOM_SECTION_MAP[categorySlug];
  const seenIds = new Set<string>();

  return media
    .filter((item) => {
      if (!item.is_published || !item.public_url) return false;
      const matchesRoom = item.section_key === sectionKey || item.category_slug === categorySlug;
      if (!matchesRoom) return false;
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    })
    .sort((a, b) => {
      if (a.media_type !== b.media_type) {
        return a.media_type === 'video' ? -1 : 1;
      }
      return a.sort_order - b.sort_order;
    });
}

function RoomCardItem({
  category,
  media,
}: {
  category: RoomCategory;
  media: MediaAsset[];
}) {
  const [currentIndex, setCurrentIndex] = useState(0);

  const orderedAssets = useMemo(
    () => selectOrderedRoomGallery(category.slug, media),
    [category.slug, media]
  );

  return (
    <article
      id={`room-${category.slug}`}
      className="group bg-white border border-[#E6E1D8] rounded-none shadow-[0_8px_28px_rgba(23,22,20,0.05)] hover:shadow-[0_18px_46px_rgba(23,22,20,0.10)] hover:border-[#D6B46A] transition-all duration-300 overflow-hidden flex flex-col justify-between h-full"
    >
      <div>
        {/* Interactive Per-Room Media Gallery: Video First, Then Room Photos */}
        <RoomMediaGallery
          roomName={category.name}
          assets={orderedAssets}
          currentIndex={currentIndex}
          onSelectIndex={setCurrentIndex}
          embeddedInCard
          showThumbnails={false}
        />

        {/* Card Summary: Room Name, Nightly Rate & Short Intro */}
        <div className="p-6 sm:p-8 pt-4 sm:pt-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="font-display text-2xl sm:text-3xl font-normal text-[#171614] group-hover:text-[#8C6822] transition-colors">
              <Link href={`/rooms/${category.slug}`}>{category.name}</Link>
            </h3>
            <p className="font-mono-tabular text-base sm:text-lg font-semibold text-[#8C6822] tabular-nums whitespace-nowrap">
              {formatNaira(category.nightly_rate_ngn)}{' '}
              <span className="font-sans text-xs font-normal text-[#6B6459]">
                per night
              </span>
            </p>
          </div>

          <p className="text-sm sm:text-base leading-relaxed text-[#5C574F]">
            {category.short_description}
          </p>
        </div>
      </div>

      {/* Card Action Row: Details + Book */}
      <div className="px-6 sm:px-8 pb-6 sm:pb-8 pt-2">
        <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#EFEAE0]">
          <Link
            href={`/rooms/${category.slug}`}
            className="inline-flex items-center justify-center min-h-[44px] rounded-none border border-[#D8D1C5] bg-white px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#171614] hover:border-[#0D0D0E] hover:bg-[#FAF9F6] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6822]"
          >
            Details
          </Link>
          <Link
            href={`/rooms/${category.slug}?book=1#reserve`}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-none bg-[#0D0D0E] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#FAF9F6] hover:bg-[#26231F] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6822]"
          >
            <span>Book</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function RoomCardGrid({ categories, media }: RoomCardGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
      {categories.map((cat) => (
        <RoomCardItem key={cat.id} category={cat} media={media} />
      ))}
    </div>
  );
}
