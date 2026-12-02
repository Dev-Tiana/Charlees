'use client';

import { useReducedMotion } from 'motion/react';

interface AboutHotelVideoProps {
  src?: string;
  poster?: string;
  title?: string;
}

export function AboutHotelVideo({
  src = '/media/property/charlees-about-hotel-tour.mp4',
  poster = '/media/property/charlees-about-hotel-tour-poster.jpg',
  title = 'Charlees Hotel and Suites Courtyard and Swimming Pool Walkthrough',
}: AboutHotelVideoProps) {
  const shouldReduce = useReducedMotion();

  return (
    <div className="relative aspect-[9/16] w-full overflow-hidden border border-[#E3DDD2] bg-[#0D0D0E]">
      <video
        src={src}
        poster={poster}
        controls
        autoPlay={!shouldReduce}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={title}
        className="block h-full w-full object-cover object-center"
      />
    </div>
  );
}
