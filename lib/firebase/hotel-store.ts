import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from './client';
import { handleFirestoreError, OperationType, sanitizeId, truncateString } from './errors';
import { seedOrSyncMediaToFirestore } from './media';
import type { AdminSnapshotData } from '@/components/admin/admin-types';
import type {
  FacilityItem,
  HotelSettings,
  PhysicalRoom,
  RoomCategory,
} from '@/lib/types';
import {
  INITIAL_FACILITIES,
  INITIAL_HOTEL_SETTINGS,
  INITIAL_MEDIA_ASSETS,
  INITIAL_PHYSICAL_ROOMS,
  INITIAL_ROOM_CATEGORIES,
} from '@/lib/db/seed-data';

function sanitizeCategoryDoc(cat: RoomCategory): Record<string, unknown> {
  return {
    id: sanitizeId(cat.id),
    slug: truncateString(cat.slug, 100),
    name: truncateString(cat.name, 100),
    nightly_rate_ngn: cat.nightly_rate_ngn,
    short_description: truncateString(cat.short_description, 500),
    editorial_description: truncateString(cat.editorial_description, 2000),
    verified_amenities: (cat.verified_amenities || []).slice(0, 24).map((a) => truncateString(a, 200)),
    max_guests_note: cat.max_guests_note ? truncateString(cat.max_guests_note, 120) : null,
    bed_configuration_note: cat.bed_configuration_note ? truncateString(cat.bed_configuration_note, 120) : null,
    dimensions_note: cat.dimensions_note ? truncateString(cat.dimensions_note, 120) : null,
    is_active: Boolean(cat.is_active),
    sort_order: cat.sort_order,
  };
}

function sanitizeRoomDoc(room: PhysicalRoom): Record<string, unknown> {
  return {
    id: sanitizeId(room.id),
    category_id: sanitizeId(room.category_id),
    room_number: truncateString(room.room_number, 32),
    floor_label: truncateString(room.floor_label, 80),
    operational_status: room.operational_status,
    housekeeping_status: room.housekeeping_status,
    notes: truncateString(room.notes || '', 500),
    is_active: Boolean(room.is_active),
    updated_at: room.updated_at || new Date().toISOString(),
  };
}

function sanitizeFacilityDoc(fac: FacilityItem): Record<string, unknown> {
  return {
    id: sanitizeId(fac.id),
    slug: truncateString(fac.slug, 100),
    name: truncateString(fac.name, 120),
    eyebrow: truncateString(fac.eyebrow, 120),
    section_key: truncateString(fac.section_key, 64),
    summary: truncateString(fac.summary, 1000),
    operating_hours: truncateString(fac.operating_hours, 120),
    access_note: truncateString(fac.access_note, 400),
    capacity_note: truncateString(fac.capacity_note, 200),
    highlights: (fac.highlights || []).slice(0, 12).map((h) => truncateString(h, 200)),
  };
}

export async function fetchPublicCatalogFromFirestore(): Promise<{
  categories: RoomCategory[];
  rooms: PhysicalRoom[];
} | null> {
  try {
    const [catSnap, roomSnap] = await Promise.all([
      getDocs(query(collection(db, 'room_categories'), where('is_active', '==', true))),
      getDocs(query(collection(db, 'physical_rooms'), where('is_active', '==', true))),
    ]);
    if (catSnap.empty) return null;
    const categories = catSnap.docs
      .map((d) => d.data() as RoomCategory)
      .sort((a, b) => a.sort_order - b.sort_order);
    const rooms = roomSnap.docs
      .map((d) => d.data() as PhysicalRoom)
      .sort((a, b) => a.room_number.localeCompare(b.room_number));
    return { categories, rooms };
  } catch {
    return null;
  }
}

export async function syncCatalogAndMediaToFirestore(
  snapshot?: Partial<AdminSnapshotData>
): Promise<{
  categories: number;
  rooms: number;
  media: number;
  facilities: number;
}> {
  const categories = snapshot?.categories ?? INITIAL_ROOM_CATEGORIES;
  const rooms = snapshot?.rooms ?? INITIAL_PHYSICAL_ROOMS;
  const media = snapshot?.media ?? INITIAL_MEDIA_ASSETS;
  const settings: HotelSettings = snapshot?.settings ?? INITIAL_HOTEL_SETTINGS;

  for (const cat of categories) {
    const id = sanitizeId(cat.id);
    try {
      await setDoc(doc(db, 'room_categories', id), sanitizeCategoryDoc(cat), { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `room_categories/${id}`);
    }
  }

  for (const room of rooms) {
    const id = sanitizeId(room.id);
    try {
      await setDoc(doc(db, 'physical_rooms', id), sanitizeRoomDoc(room), { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `physical_rooms/${id}`);
    }
  }

  for (const fac of INITIAL_FACILITIES) {
    const id = sanitizeId(fac.id);
    try {
      await setDoc(doc(db, 'facilities', id), sanitizeFacilityDoc(fac), { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `facilities/${id}`);
    }
  }

  try {
    await setDoc(doc(db, 'hotel_settings', 'default'), settings, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'hotel_settings/default');
  }

  const mediaCount = await seedOrSyncMediaToFirestore(media);

  return {
    categories: categories.length,
    rooms: rooms.length,
    media: mediaCount,
    facilities: INITIAL_FACILITIES.length,
  };
}
