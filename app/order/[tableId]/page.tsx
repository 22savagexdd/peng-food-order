import { AlertCircle } from 'lucide-react';
import { lowcodeFetch } from '@/lib/lowcode-client';
import { CategoryItem, MenuItem, TableInfo } from '@/types/food';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import DynamicOrderClient from './DynamicOrderClient';

function extractRows(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data;
    if (Array.isArray(obj.records)) return obj.records;
    if (Array.isArray(obj.items)) return obj.items;
  }
  return [];
}

function resolveImageUrl(img: unknown): string | undefined {
  if (!img) return undefined;
  if (typeof img === 'string') return img;
  if (Array.isArray(img) && img.length > 0) return resolveImageUrl(img[0]);
  if (typeof img === 'object') {
    const obj = img as Record<string, unknown>;
    if (typeof obj.url === 'string') return obj.url;
    if (typeof obj.path === 'string') return obj.path;
  }
  return undefined;
}

async function loadOrderPageData(tableParam: string): Promise<{
  categories: CategoryItem[];
  menus: MenuItem[];
  resolvedTable: TableInfo | null;
  fetchError: string | null;
}> {
  const catEndpoint = process.env.LOWCODE_ENDPOINT_CATEGORIES || '/peng_categories';
  const menuEndpoint = process.env.LOWCODE_ENDPOINT_MENU || '/peng_menu_item';
  const tableEndpoint = process.env.LOWCODE_ENDPOINT_TABLE || '/peng_table';

  try {
    const [rawCats, rawMenus, rawTables] = await Promise.all([
      lowcodeFetch<unknown>(catEndpoint, { cache: 'no-store' }),
      lowcodeFetch<unknown>(menuEndpoint, { cache: 'no-store' }),
      lowcodeFetch<unknown>(tableEndpoint, { cache: 'no-store' }).catch(() => []),
    ]);

    const categories: CategoryItem[] = extractRows(rawCats).map((row) => ({
      id: Number(row.id),
      name: String(row.name ?? 'ทั่วไป'),
    }));

    const categoryMap = new Map<number, string>(
      categories.map((c) => [c.id, c.name])
    );

    const menus: MenuItem[] = extractRows(rawMenus).map((row) => {
      const catId = Number(row.peng_categories_id ?? 0);
      return {
        id: Number(row.id),
        categoryId: catId,
        categoryName: categoryMap.get(catId) || 'อื่นๆ',
        name: String(row.name ?? ''),
        price: Number(row.price ?? 0),
        imageUrl: resolveImageUrl(row.img),
        isAvailable:
          row.is_available === true ||
          row.is_available === 'true' ||
          row.is_available === 1,
      };
    });

    const tables: TableInfo[] = extractRows(rawTables).map((row) => ({
      id: Number(row.id),
      tableNumber: Number(row.table_number ?? row.id),
      qrTable: String(row.qr_table ?? ''),
      status: row.status === 'UN' ? 'UN' : 'AV',
      seat: Number(row.seat ?? 0),
    }));

    const normalizedParam = tableParam.trim().toUpperCase();
    const resolvedTable =
      tables.find(
        (t) =>
          t.qrTable.toUpperCase() === normalizedParam ||
          String(t.tableNumber) === tableParam.trim() ||
          String(t.id) === tableParam.trim()
      ) || null;

    return { categories, menus, resolvedTable, fetchError: null };
  } catch (error) {
    console.warn('Load data from Dynamic One failed:', error);
    return {
      categories: [],
      menus: [],
      resolvedTable: null,
      fetchError:
        error instanceof Error
          ? error.message
          : 'ไม่สามารถดึงข้อมูลจากระบบหลังบ้านได้',
    };
  }
}

export default async function TableOrderPage({
  params,
}: {
  params: Promise<{ tableId: string }>;
}) {
  const { tableId } = await params;
  const decodedTable = decodeURIComponent(tableId);
  const { categories, menus, resolvedTable, fetchError } =
    await loadOrderPageData(decodedTable);

  const tableLookupId = resolvedTable
    ? resolvedTable.id
    : Number(decodedTable) || 0;
  const displayTableLabel = resolvedTable
    ? `${resolvedTable.tableNumber}`
    : decodedTable;

  return (
    <div className="min-h-screen bg-stone-200/70 flex justify-center">
      {/* กรอบหน้าจอมือถือ POS App */}
      <main className="w-full max-w-[480px] min-h-screen bg-[#FFFDF9] text-stone-900 shadow-xl border-x border-orange-100/80 relative pb-28">
        {fetchError ? (
          <div className="p-4 pt-12">
            <Alert variant="destructive" className="bg-white rounded-2xl">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>ไม่สามารถโหลดเมนูอาหารได้</AlertTitle>
              <AlertDescription className="text-xs break-words mt-1">
                {fetchError}
              </AlertDescription>
            </Alert>
          </div>
        ) : menus.length === 0 ? (
          <div className="p-4 pt-12">
            <Card className="text-center bg-white rounded-2xl">
              <CardContent className="pt-8 pb-8 space-y-2">
                <p className="font-bold text-stone-800">ยังไม่มีรายการอาหารในระบบ</p>
                <p className="text-xs text-stone-500">
                  กรุณาตรวจสอบข้อมูลในตาราง peng_menu_item
                </p>
              </CardContent>
            </Card>
          </div>
        ) : (
          <DynamicOrderClient
            tableSlug={decodedTable}
            tableLookupId={tableLookupId}
            displayTableLabel={displayTableLabel}
            categories={categories}
            initialMenu={menus}
          />
        )}
      </main>
    </div>
  );
}