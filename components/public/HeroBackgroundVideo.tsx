'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Pause, Play } from 'lucide-react';

export interface HeroVideoItem {
  src: string;
  poster: string;
  title?: string;
  objectPosition?: 'center' | 'top' | 'bottom' | string;
}

interface HeroBackgroundVideoProps {
  videos?: HeroVideoItem[];
  src?: string;
  poster?: string;
}

function resolveObjectPositionClass(position?: string): string {
  switch (position) {
    case 'top':
      return 'object-top';
    case 'bottom':
      return 'object-bottom';
    default:
      return 'object-center';
  }
}

export function HeroBackgroundVideo({ videos, src, poster }: HeroBackgroundVideoProps) {
  const playlist = useMemo<HeroVideoItem[]>(() => {
    if (videos && videos.length > 0) return videos;
    return [
      {
        src: src || '/media/hero/charlees-hotel-suites-tour.mp4',
        poster: poster || '/media/hero/charlees-hotel-suites-tour-poster.jpg',
      },
    ];
  }, [videos, src, poster]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const userPausedRef = useRef(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isInView, setIsInView] = useState(true);

  const safeIndex = activeIndex < playlist.length ? activeIndex : 0;
  const activeVideo = playlist[safeIndex];
  const objectPosClass = resolveObjectPositionClass(activeVideo.objectPosition);
  const hasMultiple = playlist.length > 1;

  const attemptPlay = useCallback((video: HTMLVideoElement | null) => {
    if (!video || userPausedRef.current) return;
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser autoplay blocked or deferred; poster frame remains visible and Play button starts playback.
      });
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        setIsInView(visible);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!isInView || userPausedRef.current) {
      video.pause();
      return;
    }

    attemptPlay(video);
  }, [attemptPlay, isInView, safeIndex, activeVideo.src]);

  const handleVideoEnded = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % playlist.length);
  }, [hasMultiple, playlist.length]);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      userPausedRef.current = false;
      setIsPlaying(true);
      attemptPlay(video);
    } else {
      userPausedRef.current = true;
      setIsPlaying(false);
      video.pause();
    }
  };

  return (
    <div ref={containerRef} className="contents">
      {/* Priority poster image keeps initial paint and playlist transitions seamless */}
      <Image
        src={activeVideo.poster}
        alt=""
        fill
        priority={safeIndex === 0}
        fetchPriority={safeIndex === 0 ? 'high' : undefined}
        sizes="100vw"
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className={`z-0 object-cover ${objectPosClass} pointer-events-none select-none`}
      />

      {/* Always-mounted, visibly displayed muted inline hero video */}
      <video
        ref={videoRef}
        key={activeVideo.src}
        src={activeVideo.src}
        poster={activeVideo.poster}
        autoPlay
        muted
        loop={!hasMultiple}
        playsInline
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
        onLoadedData={(e) => {
          if (isInView && !userPausedRef.current) {
            attemptPlay(e.currentTarget);
          }
        }}
        onCanPlay={(e) => {
          if (isInView && !userPausedRef.current && e.currentTarget.paused) {
            attemptPlay(e.currentTarget);
          }
        }}
        onPlay={() => setIsPlaying(true)}
        onPlaying={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={handleVideoEnded}
        className={`absolute inset-0 z-[1] h-full w-full object-cover ${objectPosClass} opacity-100 pointer-events-none select-none`}
      />

      {/* Subtle architectural contrast gradient so hero text reads clearly over sunlit frames */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[2] pointer-events-none bg-gradient-to-t from-[#0D0D0E]/75 via-[#0D0D0E]/20 to-[#0D0D0E]/25"
      />

      {/* Accessible ambient motion control placed clear of bottom-right floating buttons */}
      <button
        type="button"
        onClick={togglePlayback}
        aria-label={isPlaying ? 'Pause background video' : 'Play background video'}
        className="absolute top-4 right-4 sm:top-6 sm:right-8 z-20 inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 border border-[#FAF9F6]/30 bg-[#0D0D0E]/65 backdrop-blur-sm text-[#FAF9F6] text-[11px] font-medium uppercase tracking-[0.16em] whitespace-nowrap hover:border-[#D6B46A] hover:text-[#D6B46A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B46A]"
      >
        {isPlaying ? (
          <>
            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Pause</span>
          </>
        ) : (
          <>
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Play</span>
          </>
        )}
      </button>
    </div>
  );
}
