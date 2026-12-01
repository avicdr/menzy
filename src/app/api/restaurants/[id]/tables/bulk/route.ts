import { NextResponse } from 'next/server';
import prisma from '@/lib/db/prisma';
import { createTenantAccessDeniedResponse, verifyRestaurantOwnerAccess } from '@/lib/auth/tenant-verify';
import { bulkCreateRestaurantTables } from '@/lib/tables/table-service';
import { checkTableLimitAllowance } from '@/lib/payments/plans';
import { normalizeSiteUrl } from '@/lib/seo';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await verifyRestaurantOwnerAccess(id, {
      includeOrderingSettings: false,
      includeTheme: false,
    });
    if (!auth.authorized) {
      return createTenantAccessDeniedResponse(auth);
    }

    const body = await req.json();
    const { count, namingPattern, section, capacity } = body;

    const parsedCount = parseInt(count, 10);
    if (isNaN(parsedCount) || parsedCount < 1 || parsedCount > 50) {
      return NextResponse.json({ error: 'Count must be between 1 and 50.' }, { status: 400 });
    }

    // Enforce active plan's table limit (10 Starter / 25 Growth & Trial / Unlimited Pro 30+)
    const currentTableCount = await prisma.restaurantTable.count({
      where: { restaurantId: id, isArchived: false },
    });
    const limitCheck = checkTableLimitAllowance({
      planKey: auth.access?.planKey,
      country: auth.restaurant.organization?.billingCountry || auth.restaurant.country,
      currentTableCount,
      tablesToAdd: parsedCount,
    });
    if (!limitCheck.allowed) {
      return NextResponse.json(
        {
          error: limitCheck.error,
          code: 'TABLE_LIMIT_EXCEEDED',
          tableLimit: limitCheck.limit,
          currentTables: currentTableCount,
        },
        { status: 403 }
      );
    }

    const created = await bulkCreateRestaurantTables({
      restaurantId: id,
      count: parsedCount,
      namingPattern: namingPattern || 'Table {number}',
      section: section || 'Main Dining',
      capacity: parseInt(capacity || 4, 10),
    });

    const appUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000');
    const formatted = created.map((c) => ({
      id: c.table.id,
      name: c.table.name,
      section: c.table.section,
      capacity: c.table.capacity,
      qrVersion: c.table.qrVersion,
      isActive: c.table.isActive,
      scanUrl: `${appUrl}/m/${auth.restaurant.slug}?t=${c.rawToken}`,
      rawToken: c.rawToken,
    }));

    return NextResponse.json({
      success: true,
      createdCount: formatted.length,
      tables: formatted,
    });
  } catch (error: any) {
    console.error('Bulk tables error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}

