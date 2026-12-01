import Image from 'next/image';
import { MediaAsset } from '@/lib/types';

interface BrandLogoProps {
  logoAsset?: MediaAsset | null;
  variant?: 'light' | 'dark';
}

export function BrandLogo({ logoAsset, variant = 'light' }: BrandLogoProps) {
  const logoUrl = logoAsset?.public_url || '/media/property/charlees-official-logo.png';
  const altText = logoAsset?.alt_text || 'Charlees Hotel & Suites official logo';

  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 group focus:outline-none">
      <span className="relative h-10 w-10 sm:h-11 sm:w-11 overflow-hidden rounded-sm bg-[#0D0D0E] border border-[#D6B46A]/60 shadow-sm shrink-0 flex items-center justify-center p-0.5 transition-transform group-hover:scale-105">
        <Image
          src={logoUrl}
          alt={altText}
          fill
          sizes="44px"
          className="object-contain p-0.5"
          referrerPolicy="no-referrer"
          priority
        />
      </span>
      <span className="flex flex-col justify-center leading-none">
        <span
          className={`font-display text-sm sm:text-base tracking-[0.14em] font-semibold uppercase ${
            variant === 'dark' ? 'text-[#FAF9F6]' : 'text-[#171614]'
          }`}
        >
          CHARLEES
        </span>
        <span
          className={`mt-1 font-sans text-[10px] sm:text-[11px] tracking-[0.2em] font-medium uppercase ${
            variant === 'dark' ? 'text-[#D6B46A]' : 'text-[#8C6822]'
          }`}
        >
          HOTEL &amp; SUITES
        </span>
      </span>
    </span>
  );
}
