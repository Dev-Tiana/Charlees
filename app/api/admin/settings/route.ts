import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireStaffPermission } from '@/lib/auth/session';
import { updateHotelSettingsAdmin } from '@/lib/db/store';

const settingsPatchSchema = z.object({
  hotel_profile: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      address: z.string().trim().min(5).max(300).optional(),
      timezone: z.string().trim().min(3).max(60).optional(),
      currency: z.string().trim().min(3).max(10).optional(),
      phone: z.string().trim().max(40).optional(),
      whatsapp: z.string().trim().max(40).optional(),
      email: z.string().trim().email().max(160).optional(),
      checkInTimeNote: z.string().trim().max(240).optional(),
      checkOutTimeNote: z.string().trim().max(240).optional(),
      diningStatusNote: z.string().trim().max(400).optional(),
      diningEnabled: z.boolean().optional(),
      bankName: z.string().trim().max(120).optional(),
      bankAccountName: z.string().trim().max(160).optional(),
      bankAccountNumber: z
        .string()
        .trim()
        .max(30)
        .refine((v) => v === '' || /^[0-9A-Za-z\s-]{6,30}$/.test(v), {
          message: 'Bank account number must be 6 to 30 characters or left empty.',
        })
        .optional(),
      googleDriveFolderUrl: z.string().trim().max(400).optional(),
    })
    .optional(),
  cancellation_policy: z
    .object({
      advanceDaysRequired: z.number().int().min(0).max(30).optional(),
      sameDayWindowMinutes: z.number().int().min(0).max(1440).optional(),
      refundPercentageOnEligible: z.number().int().min(0).max(100).optional(),
      refundPercentageConfirmedByManagement: z.boolean().optional(),
      refundTimelineNote: z.string().trim().max(300).optional(),
      allowManagerExceptionOverride: z.boolean().optional(),
    })
    .optional(),
  analytics: z
    .object({
      gaMeasurementId: z.string().trim().max(60).optional(),
      searchConsoleVerification: z.string().trim().max(160).optional(),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireStaffPermission(req, 'settings:manage');
    const body = await req.json();
    const parsed = settingsPatchSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid settings payload.';
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }
    const updated = await updateHotelSettingsAdmin({
      settings: parsed.data as Parameters<typeof updateHotelSettingsAdmin>[0]['settings'],
      actor: { userId: session.userId, email: session.email, role: session.role },
    });
    return NextResponse.json({ ok: true, settings: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to update settings.';
    const status = msg === 'UNAUTHORIZED' ? 401 : msg === 'FORBIDDEN' ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
