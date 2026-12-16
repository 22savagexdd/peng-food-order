import fs from 'fs/promises';
import path from 'path';

type FetchOptions = RequestInit & {
  revalidate?: number | false;
};

interface MockDatabase {
  peng_categories: Record<string, unknown>[];
  peng_menu_item: Record<string, unknown>[];
  peng_table: Record<string, unknown>[];
  peng_orders: Record<string, unknown>[];
  peng_orders_detail: Record<string, unknown>[];
}

const MOCK_DB_PATH = path.join(process.cwd(), 'data', 'mock-db.json');

async function readMockDb(): Promise<MockDatabase> {
  const raw = await fs.readFile(MOCK_DB_PATH, 'utf-8');
  return JSON.parse(raw) as MockDatabase;
}

async function writeMockDb(db: MockDatabase): Promise<void> {
  await fs.writeFile(MOCK_DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
}

async function handleMockRequest<T>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  const db = await readMockDb();
  const method = (options.method || 'GET').toUpperCase();
  const cleanPath = endpoint.split('?')[0].replace(/\/$/, '');

  const catPath = (process.env.LOWCODE_ENDPOINT_CATEGORIES || '/peng_categories').replace(/\/$/, '');
  const menuPath = (process.env.LOWCODE_ENDPOINT_MENU || '/peng_menu_item').replace(/\/$/, '');
  const tablePath = (process.env.LOWCODE_ENDPOINT_TABLE || '/peng_table').replace(/\/$/, '');
  const ordersPath = (process.env.LOWCODE_ENDPOINT_ORDERS || '/peng_orders').replace(/\/$/, '');
  const detailPath = (process.env.LOWCODE_ENDPOINT_ORDERS_DETAIL || '/peng_orders_detail').replace(/\/$/, '');

  // 1. ดึงหมวดหมู่, เมนู, โต๊ะ
  if (method === 'GET' && cleanPath === catPath) {
    return { data: db.peng_categories } as T;
  }
  if (method === 'GET' && cleanPath === menuPath) {
    return { data: db.peng_menu_item } as T;
  }
  if (method === 'GET' && cleanPath === tablePath) {
    return { data: db.peng_table } as T;
  }

  // 2. สร้างหัวบิลใหม่ลง peng_orders
  if (method === 'POST' && cleanPath === ordersPath) {
    const payload = options.body ? JSON.parse(String(options.body)) : {};
    const nextId =
      db.peng_orders.length > 0
        ? Math.max(...db.peng_orders.map((o) => Number(o.id) || 0)) + 1
        : 1;

    const now = new Date().toISOString();
    const newOrder = {
      id: nextId,
      order_type: payload.order_type ?? 'ทานที่ร้าน',
      table_number: payload.table_number ?? null,
      status: payload.status ?? 'SO',
      customer_name: payload.customer_name ?? null,
      create_date: now,
      update_date: now,
    };

    db.peng_orders.push(newOrder);
    await writeMockDb(db);
    return { data: newOrder } as T;
  }

  // 3. เพิ่มรายการอาหารลง peng_orders_detail
  if (method === 'POST' && cleanPath === detailPath) {
    const payload = options.body ? JSON.parse(String(options.body)) : {};
    const nextId =
      db.peng_orders_detail.length > 0
        ? Math.max(...db.peng_orders_detail.map((d) => Number(d.id) || 0)) + 1
        : 1;

    const qty = Number(payload.qty ?? 1);
    const price = Number(payload.price ?? 0);

    const newDetail = {
      id: nextId,
      peng_orders_id: Number(payload.peng_orders_id),
      peng_menu_item_id: Number(payload.peng_menu_item_id),
      qty,
      spicy_level: payload.spicy_level ?? 'เผ็ดปกติ',
      note: payload.note ?? null,
      price,
      total_price: qty * price,
      status: payload.status ?? 'ST',
    };

    db.peng_orders_detail.push(newDetail);
    await writeMockDb(db);
    return { data: newDetail } as T;
  }

  // 4. ดึงสถานะออเดอร์รายบิล (/peng_orders/:id)
  if (method === 'GET' && cleanPath.startsWith(`${ordersPath}/`)) {
    const orderId = decodeURIComponent(cleanPath.slice(ordersPath.length + 1));
    const order = db.peng_orders.find((o) => String(o.id) === orderId);

    if (!order) {
      throw new Error(`ไม่พบออเดอร์หมายเลข #${orderId} ในระบบจำลอง`);
    }

    const totalPrice = db.peng_orders_detail
      .filter((d) => String(d.peng_orders_id) === orderId)
      .reduce((sum, d) => sum + Number(d.total_price ?? 0), 0);

    return {
      data: {
        ...order,
        total_price: totalPrice,
      },
    } as T;
  }

  throw new Error(`Mock API ยังไม่รองรับเส้นทาง: ${method} ${cleanPath}`);
}

function buildAuthHeaders(): Record<string, string> {
  const authType = process.env.LOWCODE_AUTH_TYPE || 'bearer';
  const apiKey = process.env.LOWCODE_API_KEY || '';
  const customHeader = process.env.LOWCODE_API_KEY_HEADER || 'x-api-key';

  if (!apiKey || authType === 'none') return {};
  if (authType === 'api-key') return { [customHeader]: apiKey };
  return { Authorization: `Bearer ${apiKey}` };
}

export async function lowcodeFetch<T>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  if (process.env.USE_MOCK_DATA === 'true') {
    return handleMockRequest<T>(endpoint, options);
  }

  const baseUrl = process.env.LOWCODE_API_BASE_URL;
  if (!baseUrl) {
    throw new Error('ยังไม่ได้ตั้งค่า LOWCODE_API_BASE_URL ในไฟล์ .env.local');
  }

  const { revalidate, headers, ...rest } = options;
  const url = `${baseUrl.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;

  const res = await fetch(url, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeaders(),
      ...headers,
    },
    signal: AbortSignal.timeout(10000),
    ...(revalidate !== undefined ? { next: { revalidate } } : {}),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Low-code API ${res.status}: ${detail}`);
  }

  return res.json() as Promise<T>;
}