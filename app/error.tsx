'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertCircle, RotateCcw, Home } from 'lucide-react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application Error:', error);
  }, [error]);

  return (
    <main className="min-h-screen bg-[#FAF9F6] text-[#171614] flex flex-col items-center justify-center px-6 py-24 text-center">
      <div className="w-16 h-16 bg-[#8C6822]/10 rounded-full flex items-center justify-center mb-6 text-[#8C6822]">
        <AlertCircle className="w-8 h-8" />
      </div>
      <p className="text-xs uppercase tracking-[0.22em] text-[#8C6822] mb-3">
        System Notice
      </p>
      <h1 className="font-display text-4xl sm:text-5xl font-normal tracking-tight text-[#171614] max-w-xl text-balance mb-4">
        Something went wrong at Charlees Hotel &amp; Suites
      </h1>
      <p className="text-base text-[#5C574F] max-w-md mb-8 leading-relaxed">
        We encountered an unexpected error processing your request. Please try refreshing or return home.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button
          onClick={() => reset()}
          className="inline-flex items-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] px-6 py-3 text-sm font-medium tracking-wide hover:bg-[#24221F] transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Try Again</span>
        </button>
        <Link
          href="/"
          className="inline-flex items-center gap-2 border border-[#D8D1C5] px-6 py-3 text-sm font-medium text-[#171614] hover:border-[#8C6822] transition-colors"
        >
          <Home className="w-4 h-4" />
          <span>Return Home</span>
        </Link>
      </div>
    </main>
  );
}
