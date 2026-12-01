'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { HotelSettings, MediaAsset, PaymentMethod, RoomCategory } from '@/lib/types';
import { calculateNights, formatNaira } from '@/lib/timezone';
import { trackConversionEvent } from '@/components/public/AnalyticsTracker';
import { RoomMediaGallery } from '@/components/public/RoomMediaGallery';
import { DevModeNotice } from '@/components/public/DevModeNotice';

interface AvailabilityEntry {
  category: RoomCategory;
  totalActiveRooms: number;
  availableRoomsCount: number;
  inventoryConfigured?: boolean;
  isAvailable: boolean;
  nights: number;
  estimatedTotalNgn: number;
}

interface RoomDetailClientProps {
  category: RoomCategory;
  roomAssets: MediaAsset[];
  initialToday: string;
  initialTomorrow: string;
  initialAvailability?: AvailabilityEntry | null;
  initialAvailError?: string;
  bankDetails?: Pick<
    HotelSettings['hotel_profile'],
    'bankName' | 'bankAccountName' | 'bankAccountNumber'
  >;
  onlinePaystackEnabled: boolean;
  advanceDaysRequired?: number;
  sameDayWindowMinutes?: number;
  initialOpenBooking?: boolean;
  isDevelopmentMode?: boolean;
}

export function RoomDetailClient({
  category,
  roomAssets,
  initialToday,
  initialTomorrow,
  initialAvailability = null,
  initialAvailError = '',
  bankDetails = {
    bankName: '',
    bankAccountName: '',
    bankAccountNumber: '',
  },
  onlinePaystackEnabled,
  advanceDaysRequired = 1,
  sameDayWindowMinutes = 60,
  initialOpenBooking = false,
  isDevelopmentMode = false,
}: RoomDetailClientProps) {
  const router = useRouter();
  const reserveSectionRef = useRef<HTMLElement | null>(null);
  const skipFirstFetchRef = useRef(Boolean(initialAvailability));

  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);
  const [bookingOpen, setBookingOpen] = useState(initialOpenBooking);

  const [checkInDate, setCheckInDate] = useState(initialToday);
  const [checkOutDate, setCheckOutDate] = useState(initialTomorrow);
  const [adults, setAdults] = useState(1);
  const [childrenCount, setChildrenCount] = useState(0);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<
    Extract<PaymentMethod, 'online_paystack' | 'bank_transfer'>
  >(onlinePaystackEnabled ? 'online_paystack' : 'bank_transfer');

  const [availability, setAvailability] = useState<AvailabilityEntry | null>(initialAvailability);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [availError, setAvailError] = useState(initialAvailError);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [createdPendingUrl, setCreatedPendingUrl] = useState<string | null>(null);

  // Scroll to reservation panel if ?book=1 was passed on navigation
  useEffect(() => {
    if (!initialOpenBooking) return;
    const timer = setTimeout(() => {
      reserveSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
    return () => clearTimeout(timer);
  }, [initialOpenBooking]);

  const fetchLiveAvailability = async (inDate: string, outDate: string) => {
    if (!inDate || !outDate || outDate <= inDate) {
      setAvailError('Departure date must be after arrival date.');
      return;
    }
    setCheckingAvail(true);
    setAvailError('');
    try {
      const res = await fetch(
        `/api/availability?checkIn=${encodeURIComponent(inDate)}&checkOut=${encodeURIComponent(outDate)}`
      );
      const json = await res.json();
      if (!res.ok) {
        setAvailError(json.error || 'Could not verify room availability for selected dates.');
      } else {
        const list = (json.availability || []) as AvailabilityEntry[];
        const match = list.find((entry) => entry.category.slug === category.slug) ?? null;
        setAvailability(match);
      }
    } catch {
      setAvailError('Network error while checking live room availability.');
    } finally {
      setCheckingAvail(false);
    }
  };

  useEffect(() => {
    if (skipFirstFetchRef.current) {
      skipFirstFetchRef.current = false;
      return;
    }
    if (!checkInDate || !checkOutDate || checkOutDate <= checkInDate) return;
    let active = true;
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (active) setCheckingAvail(true);
    });
    fetch(
      `/api/availability?checkIn=${encodeURIComponent(checkInDate)}&checkOut=${encodeURIComponent(checkOutDate)}`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setAvailError(json.error || 'Could not verify room availability for selected dates.');
        } else {
          setAvailError('');
          const list = (json.availability || []) as AvailabilityEntry[];
          const match = list.find((entry) => entry.category.slug === category.slug) ?? null;
          setAvailability(match);
        }
      })
      .catch(() => {
        if (active) setAvailError('Network error while verifying physical room inventory.');
      })
      .finally(() => {
        if (active) setCheckingAvail(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [checkInDate, checkOutDate, category.slug]);

  const handleOpenBooking = () => {
    setBookingOpen(true);
    setSubmitError('');
    trackConversionEvent('room_booking_opened', `/rooms/${category.slug}`, {
      categorySlug: category.slug,
    });
    setTimeout(() => {
      reserveSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const nights = Math.max(1, calculateNights(checkInDate, checkOutDate));
  const totalAmountNgn = category.nightly_rate_ngn * nights;

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInDate || !checkOutDate || checkOutDate <= checkInDate) {
      setSubmitError('Please select valid check in and check out dates.');
      return;
    }
    if (availability && !availability.isAvailable) {
      setSubmitError(
        availability.totalActiveRooms === 0
          ? `Room inventory for ${category.name} is currently being updated by hotel management. Please contact front desk reception to confirm your stay.`
          : `All physical rooms in ${category.name} are reserved for ${checkInDate} to ${checkOutDate}. Please choose different dates.`
      );
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    setCreatedPendingUrl(null);

    try {
      trackConversionEvent('booking_submit_started', `/rooms/${category.slug}`, {
        category: category.slug,
        paymentMethod,
      });

      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categorySlug: category.slug,
          checkInDate,
          checkOutDate,
          adults,
          children: childrenCount,
          guestName,
          guestEmail,
          guestPhone,
          specialRequests,
          paymentMethod,
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        setSubmitError(json.error || 'Unable to complete your reservation.');
        setSubmitting(false);
        return;
      }

      const bookingRef = json.reservation.booking_reference as string;
      const confirmationUrl = `/booking/confirmation?ref=${encodeURIComponent(
        bookingRef
      )}&email=${encodeURIComponent(guestEmail)}`;

      trackConversionEvent('booking_created', `/rooms/${category.slug}`, {
        bookingReference: bookingRef,
        category: category.slug,
      });

      if (paymentMethod === 'bank_transfer') {
        router.push(confirmationUrl);
        return;
      }

      const initRes = await fetch('/api/payments/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingReference: bookingRef,
          guestEmail,
        }),
      });
      const initJson = await initRes.json();

      if (!initRes.ok || !initJson.authorizationUrl) {
        setCreatedPendingUrl(confirmationUrl);
        setSubmitError(
          initJson.error ||
            'Unable to launch Paystack online checkout. Your pending booking reference has been created. Open your summary to pay by Bank Transfer.'
        );
        setSubmitting(false);
        return;
      }

      window.location.assign(initJson.authorizationUrl);
    } catch {
      setSubmitError('Network error while completing reservation.');
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* Side-by-Side Room Presentation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Full-Column Gallery */}
        <div className="lg:col-span-7">
          <RoomMediaGallery
            roomName={category.name}
            assets={roomAssets}
            currentIndex={currentSlideIdx}
            onSelectIndex={setCurrentSlideIdx}
            showThumbnails
          />
        </div>

        {/* Right: Dedicated Room Information & Primary Action */}
        <div className="lg:col-span-5 bg-white border border-[#E6E1D8] rounded-xl p-6 sm:p-8 shadow-[0_10px_30px_rgba(23,22,20,0.05)] space-y-6">
          <div className="border-b border-[#EFEAE0] pb-5 space-y-3">
            <p className="text-xs uppercase tracking-[0.2em] text-[#8C6822]">
              Charlees Hotel and Suites · Abraka
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-normal text-[#171614]">
              {category.name}
            </h1>
            <p className="font-mono-tabular text-2xl font-semibold text-[#8C6822] tabular-nums">
              {formatNaira(category.nightly_rate_ngn)}{' '}
              <span className="font-sans text-sm font-normal text-[#6B6459]">
                per night
              </span>
            </p>
          </div>

          <p className="text-sm sm:text-base leading-relaxed text-[#4A453E]">
            {category.editorial_description || category.short_description}
          </p>

          {/* Key Stay Specifications & Features */}
          <div className="border-t border-[#EFEAE0] pt-5 space-y-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8C6822] font-semibold">
              Room Specifications and Amenities
            </p>

            <dl className="space-y-2.5 text-sm text-[#4A453E]">
              {category.bed_configuration_note ? (
                <div className="flex justify-between gap-4 border-b border-[#F2EFE9] pb-2">
                  <dt className="text-[#6B6459]">Bed Configuration</dt>
                  <dd className="font-medium text-[#171614] text-right">
                    {category.bed_configuration_note}
                  </dd>
                </div>
              ) : null}
              {category.max_guests_note ? (
                <div className="flex justify-between gap-4 border-b border-[#F2EFE9] pb-2">
                  <dt className="text-[#6B6459]">Guest Occupancy</dt>
                  <dd className="font-medium text-[#171614] text-right">
                    {category.max_guests_note}
                  </dd>
                </div>
              ) : null}
              {category.dimensions_note ? (
                <div className="flex justify-between gap-4 border-b border-[#F2EFE9] pb-2">
                  <dt className="text-[#6B6459]">Room Layout</dt>
                  <dd className="font-medium text-[#171614] text-right">
                    {category.dimensions_note}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-b border-[#F2EFE9] pb-2">
                <dt className="text-[#6B6459]">Check In and Check Out</dt>
                <dd className="font-medium text-[#171614] text-right">
                  Check In 14:00 WAT · Check Out 12:00 WAT
                </dd>
              </div>
            </dl>

            {category.verified_amenities.length > 0 ? (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-sm text-[#4A453E]">
                {category.verified_amenities.map((amenity) => (
                  <li key={amenity} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#8C6822] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{amenity}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {/* Primary Action Button */}
          <div className="border-t border-[#EFEAE0] pt-5 space-y-3">
            <button
              type="button"
              onClick={handleOpenBooking}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D0D0E] text-[#FAF9F6] px-6 py-4 text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#26231F] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6822]"
            >
              <span>Check Availability and Reserve</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            {availability ? (
              <p className="text-xs text-center text-[#5C574F]">
                {availability.isAvailable
                  ? `${availability.availableRoomsCount} of ${availability.totalActiveRooms} rooms currently open for ${checkInDate} to ${checkOutDate}`
                  : availability.totalActiveRooms === 0
                    ? 'Room inventory is being updated by hotel management. Contact reception for booking assistance.'
                    : `Currently reserved for ${checkInDate} to ${checkOutDate}. Select other dates below.`}
              </p>
            ) : availError ? (
              <p className="text-xs text-center text-red-700">{availError}</p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Dedicated Room Availability & Reservation Flow */}
      {bookingOpen ? (
        <section
          id="reserve"
          ref={reserveSectionRef}
          aria-label={`Reserve ${category.name}`}
          className="bg-white border border-[#0D0D0E] rounded-xl p-6 sm:p-10 shadow-[0_14px_40px_rgba(23,22,20,0.06)] space-y-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E1D8] pb-5">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.2em] text-[#8C6822] font-semibold">
                Direct Room Reservation
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-[#171614]">
                Reserve {category.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setBookingOpen(false)}
              className="text-xs font-medium uppercase tracking-[0.14em] text-[#5C574F] hover:text-[#171614] underline"
            >
              Hide Form
            </button>
          </div>

          {isDevelopmentMode ? <DevModeNotice /> : null}

          <form onSubmit={handleBookingSubmit} className="space-y-8">
            {/* Step 1: Select Dates & Check Live Availability */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-[0.18em] text-[#8C6822] font-semibold">
                  1. Select Stay Dates and Guests
                </p>
                <button
                  type="button"
                  onClick={() => fetchLiveAvailability(checkInDate, checkOutDate)}
                  disabled={checkingAvail}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#D8D1C5] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#171614] hover:border-[#8C6822] transition-colors disabled:opacity-50"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#8C6822]" aria-hidden="true" />
                  <span>{checkingAvail ? 'Checking...' : 'Check Availability'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label
                    htmlFor="room-checkin"
                    className="block text-[11px] uppercase tracking-[0.18em] text-[#8C6822] mb-1.5"
                  >
                    Check In Date
                  </label>
                  <input
                    id="room-checkin"
                    type="date"
                    min={initialToday}
                    required
                    value={checkInDate}
                    onChange={(e) => {
                      const nextIn = e.target.value;
                      setCheckInDate(nextIn);
                      if (nextIn >= checkOutDate) {
                        const d = new Date(`${nextIn}T00:00:00Z`);
                        d.setUTCDate(d.getUTCDate() + 1);
                        setCheckOutDate(d.toISOString().slice(0, 10));
                      }
                    }}
                    className="w-full h-11 rounded-lg px-3 text-sm bg-[#FAF9F6] border border-[#D8D1C5] font-mono-tabular focus:outline-none focus:border-[#0D0D0E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="room-checkout"
                    className="block text-[11px] uppercase tracking-[0.18em] text-[#8C6822] mb-1.5"
                  >
                    Check Out Date
                  </label>
                  <input
                    id="room-checkout"
                    type="date"
                    min={checkInDate}
                    required
                    value={checkOutDate}
                    onChange={(e) => setCheckOutDate(e.target.value)}
                    className="w-full h-11 rounded-lg px-3 text-sm bg-[#FAF9F6] border border-[#D8D1C5] font-mono-tabular focus:outline-none focus:border-[#0D0D0E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="room-adults"
                    className="block text-[11px] uppercase tracking-[0.18em] text-[#8C6822] mb-1.5"
                  >
                    Adults
                  </label>
                  <select
                    id="room-adults"
                    value={adults}
                    onChange={(e) => setAdults(Number(e.target.value))}
                    className="w-full h-11 rounded-lg px-3 text-sm bg-[#FAF9F6] border border-[#D8D1C5] focus:outline-none focus:border-[#0D0D0E]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Adult' : 'Adults'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="room-children"
                    className="block text-[11px] uppercase tracking-[0.18em] text-[#8C6822] mb-1.5"
                  >
                    Children
                  </label>
                  <select
                    id="room-children"
                    value={childrenCount}
                    onChange={(e) => setChildrenCount(Number(e.target.value))}
                    className="w-full h-11 rounded-lg px-3 text-sm bg-[#FAF9F6] border border-[#D8D1C5] focus:outline-none focus:border-[#0D0D0E]"
                  >
                    {[0, 1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Child' : 'Children'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF9F6] border border-[#E6E1D8] px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-[#171614]">
                  <Calendar className="w-4 h-4 text-[#8C6822] shrink-0" aria-hidden="true" />
                  <span>
                    {checkingAvail
                      ? `Checking ${category.name} availability...`
                      : availError
                        ? availError
                        : availability?.isAvailable
                          ? `${category.name}: ${availability.availableRoomsCount} of ${availability.totalActiveRooms} rooms available for ${nights} ${nights === 1 ? 'night' : 'nights'}`
                          : availability && availability.totalActiveRooms === 0
                            ? `${category.name} room inventory is currently being updated by hotel management. Please contact front desk reception to confirm availability.`
                            : availability
                              ? `${category.name} is currently reserved for these dates. Please choose different dates.`
                              : `Select dates above to confirm live ${category.name} availability.`}
                  </span>
                </div>
                <span className="font-mono-tabular text-[#5C574F]">
                  {checkInDate} to {checkOutDate}
                </span>
              </div>
            </div>

            {/* Step 2: Enter Guest Details */}
            <div className="border-t border-[#EFEAE0] pt-6 space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[#8C6822] font-semibold">
                2. Enter Guest Details
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="room-guest-name"
                    className="block text-[11px] uppercase tracking-[0.18em] text-[#8C6822] mb-1.5"
                  >
                    Guest Full Name
                  </label>
                  <input
                    id="room-guest-name"
                    type="text"
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="w-full h-11 rounded-lg px-3 text-sm bg-[#FAF9F6] border border-[#D8D1C5] focus:outline-none focus:border-[#0D0D0E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="room-guest-email"
                    className="block text-[11px] uppercase tracking-[0.18em] text-[#8C6822] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="room-guest-email"
                    type="email"
                    required
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    className="w-full h-11 rounded-lg px-3 text-sm bg-[#FAF9F6] border border-[#D8D1C5] focus:outline-none focus:border-[#0D0D0E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="room-guest-phone"
                    className="block text-[11px] uppercase tracking-[0.18em] text-[#8C6822] mb-1.5"
                  >
                    Telephone or WhatsApp
                  </label>
                  <input
                    id="room-guest-phone"
                    type="tel"
                    required
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    className="w-full h-11 rounded-lg px-3 text-sm bg-[#FAF9F6] border border-[#D8D1C5] focus:outline-none focus:border-[#0D0D0E]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="room-guest-notes"
                  className="block text-[11px] uppercase tracking-[0.18em] text-[#8C6822] mb-1.5"
                >
                  Arrival Notes (Optional)
                </label>
                <textarea
                  id="room-guest-notes"
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="w-full rounded-lg p-3 text-sm bg-[#FAF9F6] border border-[#D8D1C5] focus:outline-none focus:border-[#0D0D0E]"
                />
              </div>
            </div>

            {/* Step 3: Review Reservation Summary */}
            <div className="border-t border-[#EFEAE0] pt-6 space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[#8C6822] font-semibold">
                3. Review Reservation Summary
              </p>

              <div className="rounded-xl border border-[#E6E1D8] bg-[#FAF9F6] p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#6B6459]">Room Category</p>
                  <p className="mt-1 font-display text-lg text-[#171614]">{category.name}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#6B6459]">Stay Dates</p>
                  <p className="mt-1 font-mono-tabular text-[#171614]">
                    {checkInDate} to {checkOutDate}
                  </p>
                  <p className="text-xs text-[#6B6459]">
                    {nights} {nights === 1 ? 'night' : 'nights'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#6B6459]">Guests</p>
                  <p className="mt-1 text-[#171614]">
                    {adults} {adults === 1 ? 'Adult' : 'Adults'}
                    {childrenCount > 0 ? `, ${childrenCount} ${childrenCount === 1 ? 'Child' : 'Children'}` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#6B6459]">Total Stay Amount</p>
                  <p className="mt-1 font-mono-tabular text-xl font-semibold text-[#8C6822] tabular-nums">
                    {formatNaira(totalAmountNgn)}
                  </p>
                  <p className="text-xs text-[#6B6459] font-mono-tabular">
                    {formatNaira(category.nightly_rate_ngn)} x {nights} {nights === 1 ? 'night' : 'nights'}
                  </p>
                </div>
              </div>
            </div>

            {/* Step 4: Proceed to Payment */}
            <div className="border-t border-[#EFEAE0] pt-6 space-y-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[#8C6822] font-semibold">
                4. Select Payment Method and Confirm
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('online_paystack')}
                  className={`rounded-xl p-4 text-left border transition-colors ${
                    paymentMethod === 'online_paystack'
                      ? 'border-[#0D0D0E] bg-[#FAF9F6] ring-1 ring-[#0D0D0E]'
                      : 'border-[#E6E1D8] hover:border-[#8C6822]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#171614]">
                      Online Payment via Paystack
                    </p>
                    <CreditCard className="w-4 h-4 text-[#8C6822]" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-xs text-[#5C574F]">
                    {onlinePaystackEnabled
                      ? 'Pay securely with card or bank channel on Paystack and receive instant booking verification.'
                      : 'Paystack checkout initializes directly when payment gateway keys are configured.'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('bank_transfer')}
                  className={`rounded-xl p-4 text-left border transition-colors ${
                    paymentMethod === 'bank_transfer'
                      ? 'border-[#0D0D0E] bg-[#FAF9F6] ring-1 ring-[#0D0D0E]'
                      : 'border-[#E6E1D8] hover:border-[#8C6822]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#171614]">Bank Transfer</p>
                    <Building2 className="w-4 h-4 text-[#8C6822]" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-xs text-[#5C574F]">
                    {bankDetails.bankName && bankDetails.bankAccountNumber
                      ? `${bankDetails.bankName} · ${bankDetails.bankAccountNumber}${bankDetails.bankAccountName ? ` (${bankDetails.bankAccountName})` : ''}`
                      : 'Bank transfer details configured by management'}
                  </p>
                </button>
              </div>

              {paymentMethod === 'bank_transfer' ? (
                <div className="rounded-xl border border-[#E6E1D8] bg-[#FAF9F6] p-4 text-xs grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="uppercase tracking-[0.16em] text-[#8C6822]">
                      Transfer Account Details
                    </p>
                    {bankDetails.bankName && bankDetails.bankAccountNumber ? (
                      <>
                        <p className="mt-1 font-medium text-[#171614]">{bankDetails.bankName}</p>
                        <p className="font-mono-tabular text-sm font-semibold text-[#171614]">
                          {bankDetails.bankAccountNumber}
                        </p>
                        <p className="text-[#4A453E]">{bankDetails.bankAccountName}</p>
                      </>
                    ) : (
                      <p className="mt-1 text-[#5C574F] leading-relaxed">
                        Bank transfer details are pending management configuration. Please contact reception for verified account details.
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="uppercase tracking-[0.16em] text-[#8C6822]">
                      Payment Confirmation Notice
                    </p>
                    <p className="mt-1 font-mono-tabular font-semibold text-[#171614]">
                      Amount Due: {formatNaira(totalAmountNgn)}
                    </p>
                    <p className="mt-1 text-[#5C574F]">
                      Your booking receives a reference immediately and remains pending transfer confirmation until verified by front desk reception.
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="flex items-start gap-2.5 text-xs text-[#5C574F]">
                <ShieldCheck className="w-4 h-4 text-[#8C6822] shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Advance bookings may request cancellation up to {advanceDaysRequired} day before arrival. Same day bookings may request cancellation within {sameDayWindowMinutes} minutes of creation.
                </p>
              </div>

              {submitError ? (
                <div
                  role="alert"
                  className="rounded-lg text-sm text-red-700 bg-red-50 border border-red-200 p-4 space-y-2"
                >
                  <p>{submitError}</p>
                  {createdPendingUrl ? (
                    <Link
                      href={createdPendingUrl}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#0D0D0E] underline"
                    >
                      <span>Open Pending Reservation Summary</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting || Boolean(availability && !availability.isAvailable)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D0D0E] text-[#FAF9F6] px-7 py-4 text-xs font-semibold uppercase tracking-[0.18em] hover:bg-[#26231F] transition-colors disabled:opacity-50"
              >
                <span>
                  {submitting
                    ? paymentMethod === 'online_paystack'
                      ? 'Redirecting to Paystack...'
                      : `Confirming ${category.name} Reservation...`
                    : availability && availability.totalActiveRooms === 0
                      ? 'Room Inventory Being Updated by Management'
                      : availability && !availability.isAvailable
                        ? 'Selected Dates Reserved'
                        : paymentMethod === 'online_paystack'
                          ? `Proceed to Payment (${formatNaira(totalAmountNgn)})`
                          : `Confirm ${category.name} Booking (${formatNaira(totalAmountNgn)})`}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
