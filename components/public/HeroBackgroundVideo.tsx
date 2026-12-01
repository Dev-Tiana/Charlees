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

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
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
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoActivated, setVideoActivated] = useState(false);
  const [isInView, setIsInView] = useState(true);

  const safeIndex = activeIndex < playlist.length ? activeIndex : 0;
  const activeVideo = playlist[safeIndex];
  const objectPosClass = resolveObjectPositionClass(activeVideo.objectPosition);
  const hasMultiple = playlist.length > 1;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
    const constrainedNetwork = Boolean(
      conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g'
    );

    if (prefersReducedMotion || constrainedNetwork) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    let idleId: number | null = null;

    const activate = () => setVideoActivated(true);

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(activate, { timeout: 600 });
    } else {
      timer = setTimeout(activate, 180);
    }

    return () => {
      if (idleId !== null && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId);
      }
      if (timer !== null) clearTimeout(timer);
    };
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
    if (!videoActivated) return;
    const video = videoRef.current;
    if (!video) return;

    if (!isInView || userPausedRef.current) {
      video.pause();
      return;
    }

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser autoplay blocked; priority poster remains crisply visible.
      });
    }
  }, [videoActivated, isInView, safeIndex, activeVideo.src]);

  const handleVideoEnded = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % playlist.length);
  }, [hasMultiple, playlist.length]);

  const togglePlayback = () => {
    if (!videoActivated) {
      userPausedRef.current = false;
      setVideoActivated(true);
      return;
    }
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      userPausedRef.current = false;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    } else {
      userPausedRef.current = true;
      video.pause();
    }
  };

  return (
    <div ref={containerRef} className="contents">
      {/* Priority poster image keeps initial paint & sequential transitions seamless */}
      <Image
        src={activeVideo.poster}
        alt=""
        fill
        priority={safeIndex === 0}
        fetchPriority={safeIndex === 0 ? 'high' : undefined}
        sizes="100vw"
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className={`object-cover ${objectPosClass} pointer-events-none select-none`}
      />

      {videoActivated ? (
        <video
          ref={videoRef}
          key={activeVideo.src}
          src={activeVideo.src}
          poster={activeVideo.poster}
          autoPlay
          muted
          loop={!hasMultiple}
          playsInline
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={handleVideoEnded}
          className={`absolute inset-0 h-full w-full object-cover ${objectPosClass} pointer-events-none select-none transition-opacity duration-500 ${
            isPlaying ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : null}

      {/* Accessible ambient motion control (WCAG 2.2.2) */}
      <button
        type="button"
        onClick={togglePlayback}
        aria-label={isPlaying ? 'Pause background video' : 'Play background video'}
        className="absolute bottom-4 right-4 sm:bottom-6 sm:right-8 z-20 inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 border border-[#FAF9F6]/25 bg-[#0D0D0E]/65 backdrop-blur-sm text-[#FAF9F6] text-[11px] font-medium uppercase tracking-[0.16em] whitespace-nowrap hover:border-[#D6B46A] hover:text-[#D6B46A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B46A]"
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
