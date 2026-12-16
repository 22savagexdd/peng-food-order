import { NextResponse } from 'next/server';
import { lowcodeFetch } from '@/lib/lowcode-client';
import { SpicyLevel } from '@/types/food';

interface OrderDetailInput {
  menuId: number;
  qty: number;
  spicyLevel: SpicyLevel;
  note: string | null;
  price: number;
}

interface CreateOrderBody {
  tableLookupId: number;
  customerName?: string | null;
  items: OrderDetailInput[];
}

export async function POST(request: Request) {
  const ordersEndpoint = process.env.LOWCODE_ENDPOINT_ORDERS || '/peng_orders';
  const detailEndpoint =
    process.env.LOWCODE_ENDPOINT_ORDERS_DETAIL || '/peng_orders_detail';

  try {
    const body: CreateOrderBody = await request.json();

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { message: 'กรุณาเลือกรายการอาหารอย่างน้อย 1 รายการ' },
        { status: 400 }
      );
    }

    // 1. สร้างหัวบิลในตาราง peng_orders (ไม่ส่ง total_price และ money เพราะเป็น Formula)
    const orderPayload = {
      order_type: 'ทานที่ร้าน',
      table_number: body.tableLookupId || null,
      status: 'SO',
      customer_name: body.customerName || null,
    };

    const rawOrder = await lowcodeFetch<Record<string, unknown>>(ordersEndpoint, {
      method: 'POST',
      body: JSON.stringify(orderPayload),
    });

    const orderRecord = (rawOrder.data as Record<string, unknown>) || rawOrder;
    const newOrderId = Number(orderRecord.id);

    if (!newOrderId) {
      throw new Error('สร้างหัวบิลสำเร็จแต่ไม่ได้รับค่า id จากตาราง peng_orders');
    }

    // 2. สร้างรายการอาหารในตารางลูก peng_orders_detail (ไม่ส่ง total_price เพราะเป็น Formula)
    await Promise.all(
      body.items.map((item) =>
        lowcodeFetch(detailEndpoint, {
          method: 'POST',
          body: JSON.stringify({
            peng_orders_id: newOrderId,
            peng_menu_item_id: Number(item.menuId),
            qty: Number(item.qty),
            spicy_level: item.spicyLevel || 'เผ็ดปกติ',
            note: item.note || null,
            price: Number(item.price),
            status: 'ST',
          }),
        })
      )
    );

    return NextResponse.json({
      success: true,
      orderId: newOrderId,
    });
  } catch (error) {
    console.error('Create peng_orders failed:', error);
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : 'บันทึกออเดอร์ลงระบบหลังบ้านไม่สำเร็จ',
      },
      { status: 502 }
    );
  }
}