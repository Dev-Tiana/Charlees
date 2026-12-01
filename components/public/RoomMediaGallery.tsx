'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { MediaAsset } from '@/lib/types';

interface RoomMediaGalleryProps {
  roomName: string;
  assets: MediaAsset[];
  currentIndex: number;
  onSelectIndex: (index: number) => void;
  showThumbnails?: boolean;
  embeddedInCard?: boolean;
}

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

const SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const OBJECT_POSITION_CLASSES: Record<
  NonNullable<MediaAsset['object_position']>,
  string
> = {
  center: 'object-center',
  'center-lower': 'object-[50%_75%]',
  'right-mid': 'object-[78%_54%]',
  'top-mid': 'object-[50%_45%]',
};

function resolveAssetFocusClass(asset: MediaAsset | null): string {
  if (!asset) return 'object-center';
  if (asset.object_position && OBJECT_POSITION_CLASSES[asset.object_position]) {
    return OBJECT_POSITION_CLASSES[asset.object_position];
  }
  if (asset.id.includes('twin-media-02') || asset.id.includes('twin-media-03')) {
    return 'object-[50%_75%]';
  }
  if (asset.id === 'luxury-room-05-king-bed') {
    return 'object-[50%_52%]';
  }
  return 'object-center';
}

function getWindowedIndicatorIndices(total: number, active: number, maxVisible = 7): number[] {
  if (total <= maxVisible) {
    return Array.from({ length: total }, (_, idx) => idx);
  }
  const half = Math.floor(maxVisible / 2);
  let start = Math.max(0, active - half);
  if (start + maxVisible > total) {
    start = total - maxVisible;
  }
  return Array.from({ length: maxVisible }, (_, idx) => start + idx);
}

export function RoomMediaGallery({
  roomName,
  assets,
  currentIndex,
  onSelectIndex,
  showThumbnails = false,
  embeddedInCard = false,
}: RoomMediaGalleryProps) {
  const shouldReduce = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const swipeStartX = useRef<number | null>(null);
  const swipeStartY = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const userPausedRef = useRef(false);
  const [direction, setDirection] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [userRequestedPlay, setUserRequestedPlay] = useState(false);

  const safeIndex = Math.min(Math.max(0, currentIndex), Math.max(0, assets.length - 1));
  const activeAsset = assets[safeIndex] ?? null;
  const isVideoSlide = activeAsset?.media_type === 'video';
  const focusClass = resolveAssetFocusClass(activeAsset);

  const attemptVideoPlay = useCallback((video: HTMLVideoElement | null) => {
    if (!video || userPausedRef.current) return;
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Poster remains visible if browser blocks autoplay
      });
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        setIsInView(visible);
      },
      { threshold: 0.2, rootMargin: '100px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideoSlide) return;

    const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
    const constrainedNetwork = Boolean(
      conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g'
    );

    if (!isInView && !userRequestedPlay) {
      video.pause();
      return;
    }

    if ((constrainedNetwork || userPausedRef.current) && !userRequestedPlay) {
      video.pause();
      return;
    }

    attemptVideoPlay(video);
  }, [attemptVideoPlay, isVideoSlide, safeIndex, isInView, userRequestedPlay]);

  const goToIndex = (targetIdx: number) => {
    if (assets.length <= 1) return;
    const normalized = (targetIdx + assets.length) % assets.length;
    if (normalized === safeIndex) return;
    const forwardDist = (normalized - safeIndex + assets.length) % assets.length;
    const backwardDist = (safeIndex - normalized + assets.length) % assets.length;
    setDirection(forwardDist <= backwardDist ? 1 : -1);
    setIsPlaying(false);
    setUserRequestedPlay(false);
    userPausedRef.current = false;
    onSelectIndex(normalized);
  };

  const handleStep = (delta: number) => {
    if (assets.length <= 1) return;
    setDirection(delta >= 0 ? 1 : -1);
    setIsPlaying(false);
    setUserRequestedPlay(false);
    userPausedRef.current = false;
    const next = (safeIndex + delta + assets.length) % assets.length;
    onSelectIndex(next);
  };

  const toggleVideoPlayback = () => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPausedRef.current = false;
      setUserRequestedPlay(true);
      video.defaultMuted = true;
      video.muted = true;
      const p = video.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else {
      userPausedRef.current = true;
      setUserRequestedPlay(false);
      video.pause();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) return;
    didDragRef.current = false;
    swipeStartX.current = e.touches[0].clientX;
    swipeStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (swipeStartX.current === null || swipeStartY.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? swipeStartX.current;
    const endY = e.changedTouches[0]?.clientY ?? swipeStartY.current;
    const dx = endX - swipeStartX.current;
    const dy = endY - swipeStartY.current;
    swipeStartX.current = null;
    swipeStartY.current = null;

    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      didDragRef.current = true;
      handleStep(dx < 0 ? 1 : -1);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) return;
    didDragRef.current = false;
    swipeStartX.current = e.clientX;
    swipeStartY.current = e.clientY;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || swipeStartX.current === null || swipeStartY.current === null) {
      return;
    }
    const dx = e.clientX - swipeStartX.current;
    const dy = e.clientY - swipeStartY.current;
    swipeStartX.current = null;
    swipeStartY.current = null;

    if (Math.abs(dx) > 12) {
      didDragRef.current = true;
    }

    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      handleStep(dx < 0 ? 1 : -1);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleStep(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleStep(1);
    }
  };

  const imageSizes = embeddedInCard
    ? '(max-width: 768px) 100vw, 50vw'
    : '(max-width: 1024px) 100vw, 58vw';
  const indicatorIndices = getWindowedIndicatorIndices(assets.length, safeIndex, 7);

  return (
    <div ref={containerRef} className="w-full">
      {/* Main Full-Bleed Swipeable Media Stage */}
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={`${roomName} visual gallery`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={`relative aspect-[4/3] w-full overflow-hidden bg-[#161513] select-none touch-pan-y focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6822] ${
          embeddedInCard
            ? 'border-b border-[#EFEAE0]'
            : 'rounded-xl border border-[#E6E1D8] shadow-[0_10px_30px_rgba(23,22,20,0.06)]'
        } ${assets.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        {activeAsset?.public_url ? (
          <AnimatePresence initial={false} mode="wait" custom={direction}>
            <m.div
              key={activeAsset.id}
              custom={direction}
              initial={
                shouldReduce
                  ? { opacity: 1 }
                  : { opacity: 0, x: direction * 28 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                shouldReduce
                  ? { opacity: 0 }
                  : { opacity: 0, x: direction * -28 }
              }
              transition={{ duration: shouldReduce ? 0 : 0.24, ease: SLIDE_EASE }}
              className="absolute inset-0 h-full w-full"
            >
              {activeAsset.media_type === 'video' ? (
                <div className="relative h-full w-full bg-[#0D0D0E]">
                  {activeAsset.poster_url ? (
                    <Image
                      src={activeAsset.poster_url}
                      alt={activeAsset.alt_text || activeAsset.title || roomName}
                      fill
                      priority={safeIndex === 0 && !embeddedInCard}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      sizes={imageSizes}
                      className={`z-0 object-cover ${focusClass} pointer-events-none select-none`}
                    />
                  ) : null}

                  <video
                    ref={videoRef}
                    src={activeAsset.public_url}
                    poster={activeAsset.poster_url}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload={safeIndex === 0 ? 'metadata' : 'auto'}
                    aria-label={activeAsset.alt_text || `${roomName} walkthrough video`}
                    onLoadedData={(e) => {
                      if (isInView && !userPausedRef.current) {
                        attemptVideoPlay(e.currentTarget);
                      }
                    }}
                    onCanPlay={(e) => {
                      if (isInView && !userPausedRef.current && e.currentTarget.paused) {
                        attemptVideoPlay(e.currentTarget);
                      }
                    }}
                    onPlay={() => setIsPlaying(true)}
                    onPlaying={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onClick={toggleVideoPlayback}
                    className={`relative z-[1] h-full w-full object-cover ${focusClass} opacity-100`}
                  />

                  <button
                    type="button"
                    onTouchStart={(e) => e.stopPropagation()}
                    onTouchEnd={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    onPointerUp={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      didDragRef.current = false;
                      toggleVideoPlayback();
                    }}
                    aria-label={isPlaying ? `Pause ${roomName} video` : `Play ${roomName} video`}
                    className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 min-h-[38px] rounded-md px-3 py-1.5 bg-[#0D0D0E]/80 border border-[#FAF9F6]/25 text-[#FAF9F6] text-[11px] uppercase tracking-[0.16em] hover:border-[#D6B46A] hover:text-[#D6B46A] transition-colors"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Play Video</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <Image
                  src={activeAsset.public_url}
                  alt={activeAsset.alt_text || activeAsset.title || roomName}
                  fill
                  priority={safeIndex === 0 && !embeddedInCard}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  sizes={imageSizes}
                  className={`object-cover ${focusClass}`}
                />
              )}
            </m.div>
          </AnimatePresence>
        ) : (
          <div className="relative flex h-full w-full flex-col justify-between p-6 sm:p-8 bg-gradient-to-br from-[#F4F1EA] via-[#EAE5DC] to-[#E2DDD2] text-[#171614]">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[#8C6822]">
              <span>Charlees Hotel &amp; Suites</span>
              <span>{roomName}</span>
            </div>
            <div className="space-y-2 max-w-md">
              <p className="font-display text-2xl sm:text-3xl font-normal">
                {roomName} Photography
              </p>
              <p className="text-xs leading-relaxed text-[#5C574F]">
                Verified property photographs for the {roomName} appear here once uploaded by Charlees Hotel management in the Media Library.
              </p>
            </div>
            <span className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#6B6459]">
              Abraka, Delta State
            </span>
          </div>
        )}

        {/* Prev / Next Navigation Buttons */}
        {assets.length > 1 ? (
          <>
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleStep(-1);
              }}
              aria-label={`Previous ${roomName} visual`}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-[#0D0D0E]/75 border border-[#FAF9F6]/25 text-[#FAF9F6] flex items-center justify-center hover:bg-[#0D0D0E] hover:border-[#D6B46A] transition-colors focus-visible:outline-2 focus-visible:outline-[#D6B46A]"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onTouchStart={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleStep(1);
              }}
              aria-label={`Next ${roomName} visual`}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-[#0D0D0E]/75 border border-[#FAF9F6]/25 text-[#FAF9F6] flex items-center justify-center hover:bg-[#0D0D0E] hover:border-[#D6B46A] transition-colors focus-visible:outline-2 focus-visible:outline-[#D6B46A]"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="absolute bottom-3 right-3 z-10 rounded-md bg-[#0D0D0E]/85 border border-[#FAF9F6]/15 text-[#FAF9F6] px-2.5 py-1 text-[11px] font-mono-tabular">
              {safeIndex + 1} / {assets.length}
              {isVideoSlide ? ' · Video' : ''}
            </div>
          </>
        ) : null}
      </div>

      {/* Compact single-row bar inside room cards; full caption + thumbnail options on detail pages */}
      {embeddedInCard ? (
        activeAsset ? (
          <div className="px-6 sm:px-8 pt-3.5 flex items-center justify-between gap-3">
            <p className="truncate text-xs font-medium text-[#5C574F]">
              {isVideoSlide ? 'Room Video Tour' : activeAsset.title || roomName}
            </p>
            {assets.length > 1 ? (
              <div
                className="flex items-center gap-1 shrink-0"
                role="tablist"
                aria-label={`${roomName} slide indicators`}
              >
                {indicatorIndices.map((idx) => {
                  const asset = assets[idx];
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={
                        asset.media_type === 'video'
                          ? `View ${roomName} video tour (slide ${idx + 1})`
                          : `View ${roomName} photo ${idx + 1}`
                      }
                      onClick={() => goToIndex(idx)}
                      className="py-1.5 px-0.5 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#8C6822]"
                    >
                      <span
                        className={`block h-1.5 rounded-full transition-all duration-200 ${
                          isActive
                            ? 'w-5 bg-[#8C6822]'
                            : 'w-1.5 bg-[#D4CEC3] hover:bg-[#8C6822]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null
      ) : (
        <>
          {activeAsset ? (
            <div className="mt-3 flex items-center justify-between gap-4 text-xs text-[#5C574F]">
              <p className="truncate font-medium text-[#171614]">{activeAsset.title || roomName}</p>
              {assets.length > 1 ? (
                <span className="text-[11px] uppercase tracking-[0.14em] text-[#8C6822] whitespace-nowrap shrink-0">
                  Swipe or tap arrows
                </span>
              ) : null}
            </div>
          ) : null}

          {showThumbnails && assets.length > 1 ? (
            <div
              className="mt-4 grid grid-cols-5 sm:grid-cols-6 gap-2"
              role="tablist"
              aria-label={`${roomName} visual thumbnails`}
            >
              {assets.map((asset, idx) => {
                const isActive = idx === safeIndex;
                const thumbSrc =
                  asset.media_type === 'video' ? asset.poster_url || '' : asset.public_url;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={
                      asset.media_type === 'video'
                        ? `View ${roomName} video tour (slide ${idx + 1})`
                        : `View ${roomName} photo ${idx + 1}`
                    }
                    onClick={() => goToIndex(idx)}
                    className={`relative aspect-[4/3] w-full overflow-hidden rounded-lg border transition-all focus-visible:outline-2 focus-visible:outline-[#8C6822] ${
                      isActive
                        ? 'border-[#0D0D0E] ring-2 ring-[#D6B46A] ring-offset-1'
                        : 'border-[#E6E1D8] opacity-75 hover:opacity-100 hover:border-[#8C6822]'
                    }`}
                  >
                    {thumbSrc ? (
                      <Image
                        src={thumbSrc}
                        alt=""
                        fill
                        loading="lazy"
                        sizes="120px"
                        referrerPolicy="no-referrer"
                        className={`object-cover ${resolveAssetFocusClass(asset)}`}
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-[#161513] text-[#FAF9F6] text-[10px]">
                        {idx + 1}
                      </span>
                    )}
                    {asset.media_type === 'video' ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-[#0D0D0E]/35 text-[#FAF9F6]">
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}

          {!showThumbnails && assets.length > 1 ? (
            <div
              className="mt-3 flex flex-wrap items-center justify-center gap-1"
              role="tablist"
              aria-label={`${roomName} slide indicators`}
            >
              {assets.map((asset, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={
                      asset.media_type === 'video'
                        ? `View ${roomName} video tour (slide ${idx + 1})`
                        : `View ${roomName} photo ${idx + 1}`
                    }
                    onClick={() => goToIndex(idx)}
                    className="py-1.5 px-1 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#8C6822]"
                  >
                    <span
                      className={`block h-1.5 transition-all duration-200 ${
                        isActive
                          ? 'w-5 bg-[#0D0D0E]'
                          : 'w-1.5 bg-[#C8C0B2] hover:bg-[#8C6822]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
