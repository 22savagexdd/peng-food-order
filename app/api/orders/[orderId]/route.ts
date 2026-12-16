import { NextResponse } from 'next/server';
import { lowcodeFetch } from '@/lib/lowcode-client';
import { OrderStatusCode, OrderStatusDetail } from '@/types/food';

function normalizeOrderStatus(raw: unknown): OrderStatusCode {
  const code = String(raw ?? '').trim().toUpperCase();
  if (code === 'DO') return 'DO';
  if (code === 'FN') return 'FN';
  if (code === 'MN') return 'MN';
  if (code === 'PD') return 'PD';
  return 'SO';
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params;
  const decodedOrderId = decodeURIComponent(orderId);
  const ordersEndpoint = process.env.LOWCODE_ENDPOINT_ORDERS || '/peng_orders';

  try {
    const raw = await lowcodeFetch<Record<string, unknown>>(
      `${ordersEndpoint}/${encodeURIComponent(decodedOrderId)}`,
      { cache: 'no-store' }
    );

    const record = (raw.data as Record<string, unknown>) || raw;

    const detail: OrderStatusDetail = {
      orderId: String(record.id ?? decodedOrderId),
      tableNumber: String(record.table_number ?? '-'),
      status: normalizeOrderStatus(record.status),
      updatedAt: String(
        record.update_date ?? record.create_date ?? new Date().toISOString()
      ),
      totalPrice:
        record.total_price !== undefined && record.total_price !== null
          ? Number(record.total_price)
          : undefined,
    };

    return NextResponse.json(detail);
  } catch (error) {
    console.error('Fetch peng_orders status failed:', error);
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : 'ไม่สามารถดึงสถานะออเดอร์ได้',
      },
      { status: 502 }
    );
  }
}