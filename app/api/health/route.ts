import { NextResponse } from 'next/server';
import { HotelDataService } from '@/lib/services/hotel-data-service';
import { createSupabaseAdminClient, isSupabaseConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const storageMode = HotelDataService.getStorageMode();
  const developmentMode = HotelDataService.isDevelopmentMockMode();

  let dbHealthy = true;
  let dbError: string | null = null;
  let roomCategoriesCount = 0;
  let activePhysicalRoomsCount = 0;
  let categoriesMissingRooms: string[] = [];

  try {
    if (isSupabaseConfigured()) {
      const sb = createSupabaseAdminClient();
      if (!sb) {
        dbHealthy = false;
        dbError = 'Supabase client could not be initialized.';
      } else {
        const [catsRes, roomsRes] = await Promise.all([
          sb.from('room_categories').select('id, slug, name, is_active').eq('is_active', true),
          sb.from('physical_rooms').select('id, category_id, is_active').eq('is_active', true),
        ]);
        if (catsRes.error || roomsRes.error) {
          dbHealthy = false;
          dbError = catsRes.error?.message || roomsRes.error?.message || 'Database query failed.';
        } else {
          const cats = catsRes.data || [];
          const rooms = roomsRes.data || [];
          roomCategoriesCount = cats.length;
          activePhysicalRoomsCount = rooms.length;
          categoriesMissingRooms = cats
            .filter((c) => !rooms.some((r) => r.category_id === c.id))
            .map((c) => c.slug as string);
        }
      }
    } else {
      const [cats, rooms] = await Promise.all([
        HotelDataService.getRoomCategories(),
        HotelDataService.getPhysicalRooms(),
      ]);
      const activeRooms = rooms.filter((r) => r.is_active);
      roomCategoriesCount = cats.length;
      activePhysicalRoomsCount = activeRooms.length;
      categoriesMissingRooms = cats
        .filter((c) => !activeRooms.some((r) => r.category_id === c.id))
        .map((c) => c.slug);
    }
  } catch (err) {
    dbHealthy = false;
    dbError = err instanceof Error ? err.message : 'Health check database failure.';
  }

  return NextResponse.json(
    {
      ok: dbHealthy,
      service: 'Charlees Hotel & Suites API',
      storageMode,
      developmentMode,
      dbHealthy,
      dbError,
      roomCategoriesCount,
      activePhysicalRoomsCount,
      inventoryConfigured: activePhysicalRoomsCount > 0,
      categoriesMissingRooms,
      paystackConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY?.trim()),
      timezone: 'Africa/Lagos',
    },
    { status: dbHealthy ? 200 : 500 }
  );
}
