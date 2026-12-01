'use client';

import Script from 'next/script';

type WindowWithGtag = Window & {
  gtag?: (command: string, action: string, params?: Record<string, unknown>) => void;
};

export function trackConversionEvent(
  eventName: string,
  path: string,
  metadata?: Record<string, unknown>
) {
  try {
    const win = typeof window !== 'undefined' ? (window as WindowWithGtag) : undefined;
    if (win && typeof win.gtag === 'function') {
      win.gtag('event', eventName, { page_path: path, ...metadata });
    }
    fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event_name: eventName, path, metadata }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Non-blocking analytics beacon
  }
}

export function AnalyticsTracker({ measurementId }: { measurementId?: string }) {
  return (
    <>
      {measurementId ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
            strategy="afterInteractive"
          />
          <Script id="charlees-ga4" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${measurementId}');
            `}
          </Script>
        </>
      ) : null}
    </>
  );
}
