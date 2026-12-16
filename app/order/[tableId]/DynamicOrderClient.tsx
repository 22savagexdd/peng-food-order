'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShoppingBag,
  Plus,
  Minus,
  Search,
  UtensilsCrossed,
  Flame,
  AlertCircle,
  Sparkles,
  Check,
  X,
  Receipt,
  SlidersHorizontal,
} from 'lucide-react';
import { CategoryItem, MenuItem, CartItem, SpicyLevel } from '@/types/food';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface Props {
  tableSlug: string;
  tableLookupId: number;
  displayTableLabel: string;
  categories: CategoryItem[];
  initialMenu: MenuItem[];
}

const SPICY_OPTIONS: { level: SpicyLevel; chilies: number; hint: string }[] = [
  { level: 'ไม่เผ็ด', chilies: 0, hint: 'ไม่ใส่พริก' },
  { level: 'เผ็ดน้อย', chilies: 1, hint: 'กลมกล่อม' },
  { level: 'เผ็ดปกติ', chilies: 2, hint: 'สูตรร้าน' },
  { level: 'เผ็ดมาก', chilies: 3, hint: 'จัดจ้าน' },
];

const QUICK_NOTES = ['ไม่ใส่ผัก', 'แยกพริก', 'ไม่ใส่ผงชูรส', 'เพิ่มข้าว', 'ไม่กระเทียม'];

function buildCartKey(menuId: number, spicyLevel: SpicyLevel, note: string): string {
  return `${menuId}::${spicyLevel}::${note.trim()}`;
}

export default function DynamicOrderClient({
  tableSlug,
  tableLookupId,
  displayTableLabel,
  categories,
  initialMenu,
}: Props) {
  const router = useRouter();
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'ALL'>('ALL');
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState<string>('');

  // State สำหรับ Bottom Sheet ปรับแต่งเมนู
  const [activeMenu, setActiveMenu] = useState<MenuItem | null>(null);
  const [modalSpicy, setModalSpicy] = useState<SpicyLevel>('เผ็ดปกติ');
  const [modalNote, setModalNote] = useState<string>('');
  const [modalQty, setModalQty] = useState<number>(1);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [lastOrderId, setLastOrderId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(`last_order_${tableSlug}`);
    if (saved) setLastOrderId(saved);
  }, [tableSlug]);

  const filteredMenu = useMemo(() => {
    return initialMenu.filter((item) => {
      const matchCat =
        selectedCategoryId === 'ALL' || item.categoryId === selectedCategoryId;
      const matchSearch =
        !searchQuery.trim() ||
        item.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
      return matchCat && matchSearch;
    });
  }, [initialMenu, selectedCategoryId, searchQuery]);

  const groupedSections = useMemo(() => {
    if (selectedCategoryId !== 'ALL' || searchQuery.trim()) {
      return null;
    }
    return categories
      .map((cat) => ({
        category: cat,
        items: initialMenu.filter((m) => m.categoryId === cat.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, initialMenu, selectedCategoryId, searchQuery]);

  const totalItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const totalAmount = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  // เปิด Bottom Sheet เลือกระดับความเผ็ด/โน้ต
  const openCustomizeSheet = (menu: MenuItem) => {
    if (!menu.isAvailable) return;
    setErrorMessage(null);
    setActiveMenu(menu);
    setModalSpicy('เผ็ดปกติ');
    setModalNote('');
    setModalQty(1);
  };

  // กดปุ่ม "+ เพิ่ม" ด่วนบนการ์ด (สไตล์ญี่ปุ่น/ชาบู POS)
  const handleQuickAdd = (e: React.MouseEvent, menu: MenuItem) => {
    e.stopPropagation();
    if (!menu.isAvailable) return;

    const defaultSpicy: SpicyLevel = 'เผ็ดปกติ';
    const cartKey = buildCartKey(menu.id, defaultSpicy, '');

    setCart((prev) => {
      const existing = prev.find((item) => item.cartKey === cartKey);
      if (existing) {
        return prev.map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          cartKey,
          menuId: menu.id,
          name: menu.name,
          unitPrice: menu.price,
          spicyLevel: defaultSpicy,
          note: '',
          quantity: 1,
        },
      ];
    });
  };

  // กดปุ่ม "-" ด่วนบนการ์ด
  const handleQuickDecrease = (e: React.MouseEvent, menuId: number) => {
    e.stopPropagation();
    setCart((prev) => {
      // หาจากรายการล่าสุดของเมนูนี้ในตะกร้าเพื่อลดจำนวน
      const targetIndex = [...prev]
        .map((item, idx) => ({ item, idx }))
        .reverse()
        .find(({ item }) => item.menuId === menuId)?.idx;

      if (targetIndex === undefined) return prev;

      return prev
        .map((item, idx) =>
          idx === targetIndex ? { ...item, quantity: item.quantity - 1 } : item
        )
        .filter((item) => item.quantity > 0);
    });
  };

  const toggleQuickNote = (tag: string) => {
    setModalNote((prev) => {
      const parts = prev
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.includes(tag)) {
        return parts.filter((p) => p !== tag).join(', ');
      }
      return [...parts, tag].join(', ');
    });
  };

  const handleConfirmAdd = () => {
    if (!activeMenu) return;
    const trimmedNote = modalNote.trim();
    const cartKey = buildCartKey(activeMenu.id, modalSpicy, trimmedNote);

    setCart((prev) => {
      const existing = prev.find((item) => item.cartKey === cartKey);
      if (existing) {
        return prev.map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + modalQty }
            : item
        );
      }
      return [
        ...prev,
        {
          cartKey,
          menuId: activeMenu.id,
          name: activeMenu.name,
          unitPrice: activeMenu.price,
          spicyLevel: modalSpicy,
          note: trimmedNote,
          quantity: modalQty,
        },
      ];
    });

    setActiveMenu(null);
  };

  const updateCartItemQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const submitOrder = async () => {
    if (cart.length === 0) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableLookupId,
          customerName: customerName.trim() || null,
          items: cart.map((item) => ({
            menuId: item.menuId,
            qty: item.quantity,
            spicyLevel: item.spicyLevel,
            note: item.note || null,
            price: item.unitPrice,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'ส่งออเดอร์ไม่สำเร็จ');

      setCart([]);
      setCustomerName('');
      setIsCartOpen(false);
      localStorage.setItem(`last_order_${tableSlug}`, String(data.orderId));

      router.push(
        `/order/${encodeURIComponent(tableSlug)}/status/${encodeURIComponent(
          String(data.orderId)
        )}`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // การ์ดเมนู 2 คอลัมน์ สไตล์ POS ญี่ปุ่น/ชาบู + สีสดใส
  const renderGridCard = (menu: MenuItem, isRecommended = false) => {
    const qtyInCart = cart
      .filter((c) => c.menuId === menu.id)
      .reduce((sum, c) => sum + c.quantity, 0);

    return (
      <div
        key={menu.id}
        onClick={() => openCustomizeSheet(menu)}
        className={`group bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-150 ${
          qtyInCart > 0
            ? 'border-[#FF5A1F] ring-2 ring-orange-500/15 shadow-md'
            : 'border-orange-100 shadow-sm hover:border-orange-300'
        } ${menu.isAvailable ? 'cursor-pointer active:scale-[0.99]' : 'opacity-60 cursor-not-allowed'}`}
      >
        <div>
          {/* รูปภาพอาหารใหญ่ + ป้ายราคาทับมุมขวาล่าง */}
          <div className="relative aspect-square w-full bg-orange-50 overflow-hidden">
            {menu.imageUrl ? (
              <img
                src={menu.imageUrl}
                alt={menu.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-orange-100 to-amber-100 flex flex-col items-center justify-center">
                <UtensilsCrossed className="w-8 h-8 text-[#FF5A1F]/40 mb-1" />
                <span className="text-[10px] font-semibold text-orange-400">
                  {menu.categoryName}
                </span>
              </div>
            )}

            {/* ป้ายเมนูขายดี */}
            {(isRecommended || menu.categoryId === 1) && menu.isAvailable && (
              <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFB800] text-stone-950 text-[10px] font-extrabold shadow-sm">
                <Sparkles className="w-2.5 h-2.5" />
                แนะนำ
              </span>
            )}

            {/* ป้ายปรับรสชาติ (บอกใบ้ว่าแตะรูปเพื่อเลือกความเผ็ดได้) */}
            {menu.isAvailable && (
              <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/90 backdrop-blur-sm text-stone-700 flex items-center justify-center shadow-sm">
                <SlidersHorizontal className="w-3 h-3 text-[#FF5A1F]" />
              </span>
            )}

            {/* ป้ายราคาเด่นชัดทับมุมล่างขวาของรูป */}
            <div className="absolute bottom-2 right-2 px-2.5 py-0.5 rounded-full bg-stone-950/85 backdrop-blur-sm text-[#FFB800] font-extrabold text-xs shadow">
              ฿{menu.price.toLocaleString()}
            </div>

            {!menu.isAvailable && (
              <div className="absolute inset-0 bg-stone-950/55 flex items-center justify-center">
                <span className="px-3 py-1 rounded-full bg-white text-stone-900 text-xs font-extrabold shadow">
                  หมดชั่วคราว
                </span>
              </div>
            )}
          </div>

          {/* ชื่อเมนู */}
          <div className="p-2.5 pb-1.5">
            <h3 className="font-bold text-stone-900 text-sm leading-snug line-clamp-2 min-h-[2.5rem]">
              {menu.name}
            </h3>
          </div>
        </div>

        {/* ปุ่มกดสั่งเร็ว "+ เพิ่ม" หรือแถบ "- 1 +" อยู่บนการ์ดเลย */}
        <div className="p-2.5 pt-1">
          {!menu.isAvailable ? (
            <div className="w-full h-9 rounded-xl bg-stone-100 text-stone-400 text-xs font-bold flex items-center justify-center">
              สินค้าหมด
            </div>
          ) : qtyInCart === 0 ? (
            <button
              type="button"
              onClick={(e) => handleQuickAdd(e, menu)}
              className="w-full h-9 rounded-xl bg-gradient-to-r from-[#FF5A1F] to-[#FF7A00] hover:from-[#E64A10] hover:to-[#F06D00] text-white font-extrabold text-xs flex items-center justify-center gap-1 shadow-sm active:scale-95 transition"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              เพิ่ม
            </button>
          ) : (
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full h-9 rounded-xl bg-orange-50 border border-[#FF5A1F]/40 flex items-center justify-between px-1.5"
            >
              <button
                type="button"
                onClick={(e) => handleQuickDecrease(e, menu.id)}
                className="w-7 h-7 rounded-lg bg-white text-[#FF5A1F] border border-orange-200 flex items-center justify-center shadow-sm active:scale-90 transition"
              >
                <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
              <span className="text-sm font-extrabold text-[#FF5A1F]">
                {qtyInCart}
              </span>
              <button
                type="button"
                onClick={(e) => handleQuickAdd(e, menu)}
                className="w-7 h-7 rounded-lg bg-[#FF5A1F] text-white flex items-center justify-center shadow-sm active:scale-90 transition"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* 1. Sticky POS Mobile Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-orange-100">
        <div className="px-3.5 h-14 flex items-center justify-between gap-2">
          {/* ซ้าย: ป้ายโต๊ะสีสดใส + ชื่อร้าน */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="px-3 py-1 rounded-xl bg-gradient-to-r from-[#FF5A1F] to-[#FF8A00] text-white font-extrabold text-xs shadow-sm shrink-0 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFB800] animate-ping" />
              โต๊ะ {displayTableLabel}
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-stone-900 truncate">
                ครัวคุณเป้ง POS
              </h1>
              <p className="text-[10px] text-stone-400 truncate">
                แตะรูปเพื่อเลือกความเผ็ด • กด + เพื่อสั่งด่วน
              </p>
            </div>
          </div>

          {/* ขวา: ปุ่มค้นหา + ปุ่มบิล/สถานะ */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen((prev) => !prev);
                if (isSearchOpen) setSearchQuery('');
              }}
              aria-label="ค้นหาเมนู"
              className={`w-9 h-9 rounded-xl flex items-center justify-center border transition ${
                isSearchOpen || searchQuery
                  ? 'bg-orange-50 border-[#FF5A1F] text-[#FF5A1F]'
                  : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-orange-50'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>

            {lastOrderId ? (
              <Link
                href={`/order/${encodeURIComponent(tableSlug)}/status/${encodeURIComponent(
                  lastOrderId
                )}`}
                className="relative h-9 px-3 rounded-xl bg-amber-400 hover:bg-amber-500 text-stone-950 font-extrabold text-xs flex items-center gap-1.5 shadow-sm transition"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>บิล #{lastOrderId}</span>
                <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
              </Link>
            ) : (
              <div className="h-9 px-2.5 rounded-xl bg-stone-50 border border-stone-200 text-stone-400 font-bold text-xs flex items-center gap-1">
                <Receipt className="w-3.5 h-3.5" />
                <span>บิล</span>
              </div>
            )}
          </div>
        </div>

        {/* ช่องค้นหาแบบกางเปิด-ปิดได้ */}
        {isSearchOpen && (
          <div className="px-3.5 pb-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-orange-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                autoFocus
                placeholder="พิมพ์ชื่อเมนูที่ต้องการค้นหา..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-8 h-9 rounded-xl bg-orange-50/60 border-orange-200 text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* 2. แถบหมวดหมู่เลื่อนซ้าย-ขวา (Sticky Category Pills) */}
        <div className="px-3.5 py-2.5 bg-[#FFFDF9] border-t border-orange-100/70 flex gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('ALL')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
              selectedCategoryId === 'ALL'
                ? 'bg-[#FF5A1F] text-white shadow-sm'
                : 'bg-white text-stone-600 border border-orange-200/80 hover:border-[#FF5A1F]'
            }`}
          >
            ทั้งหมด
          </button>
          {categories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#FF5A1F] text-white shadow-sm'
                    : 'bg-white text-stone-600 border border-orange-200/80 hover:border-[#FF5A1F]'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </header>

      {/* 3. รายการเมนู 2 คอลัมน์ */}
      <div className="p-3.5 space-y-6">
        {groupedSections ? (
          groupedSections.map((group) => (
            <section key={group.category.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-[#FF5A1F] to-[#FFB800]" />
                  <h2 className="text-base font-extrabold text-stone-900">
                    {group.category.name}
                  </h2>
                </div>
                <span className="text-[11px] font-bold text-orange-500 bg-orange-50 px-2 py-0.5 rounded-full">
                  {group.items.length} เมนู
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {group.items.map((menu) =>
                  renderGridCard(menu, group.category.id === 1)
                )}
              </div>
            </section>
          ))
        ) : filteredMenu.length === 0 ? (
          <div className="bg-white rounded-2xl border border-orange-100 text-center py-12 px-4 space-y-1.5">
            <p className="text-sm font-extrabold text-stone-800">ไม่พบเมนูที่ค้นหา</p>
            <p className="text-xs text-stone-400">
              ลองเปลี่ยนคำค้นหาหรือเลือกหมวดหมู่ &quot;ทั้งหมด&quot;
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredMenu.map((menu) => renderGridCard(menu))}
          </div>
        )}
      </div>

      {/* 4. แถบตะกร้าลอยติดขอบล่าง (Thumb-Friendly Floating Cart Bar) */}
      {totalItems > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-full max-w-[480px] px-3.5 z-40">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="w-full h-14 rounded-2xl bg-gradient-to-r from-[#FF5A1F] via-[#FF6B1A] to-[#FF8A00] text-white shadow-xl shadow-orange-500/30 flex items-center justify-between px-4 active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-8 min-w-8 px-2 rounded-xl bg-[#FFB800] text-stone-950 text-xs font-extrabold flex items-center justify-center shadow-sm">
                {totalItems}
              </span>
              <div className="text-left">
                <p className="text-sm font-extrabold leading-tight">
                  ดูตะกร้าสั่งอาหาร
                </p>
                <p className="text-[10px] text-white/85">
                  กดเพื่อตรวจสอบรายการและส่งเข้าครัว
                </p>
              </div>
            </div>
            <span className="text-lg font-extrabold text-white">
              ฿{totalAmount.toLocaleString()}
            </span>
          </button>
        </div>
      )}

      {/* 5. Bottom Sheet เลือกระดับความเผ็ด & โน้ตเพิ่มเติม */}
      <Sheet
        open={Boolean(activeMenu)}
        onOpenChange={(open) => {
          if (!open) setActiveMenu(null);
        }}
      >
        <SheetContent
          side="bottom"
          className="max-w-[480px] mx-auto rounded-t-3xl p-0 overflow-hidden bg-white border-t-0 max-h-[90vh]"
        >
          {activeMenu && (
            <div className="flex flex-col max-h-[90vh]">
              {/* ขีดจับด้านบน (Drag Handle) */}
              <div className="pt-2.5 pb-1 flex justify-center bg-white">
                <span className="w-10 h-1.5 rounded-full bg-stone-200" />
              </div>

              <div className="px-5 pt-2 pb-5 overflow-y-auto space-y-5">
                {/* หัวข้อเมนูพร้อมรูปย่อ */}
                <div className="flex gap-3.5 items-center">
                  <div className="w-20 h-20 rounded-2xl bg-orange-50 overflow-hidden shrink-0 border border-orange-100">
                    {activeMenu.imageUrl ? (
                      <img
                        src={activeMenu.imageUrl}
                        alt={activeMenu.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <UtensilsCrossed className="w-7 h-7 text-orange-300" />
                      </div>
                    )}
                  </div>
                  <SheetHeader className="text-left space-y-1 flex-1">
                    <span className="inline-block w-fit px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {activeMenu.categoryName}
                    </span>
                    <SheetTitle className="text-base font-extrabold text-stone-900 leading-snug">
                      {activeMenu.name}
                    </SheetTitle>
                    <SheetDescription className="text-base font-extrabold text-[#FF5A1F]">
                      ฿{activeMenu.price.toLocaleString()}
                    </SheetDescription>
                  </SheetHeader>
                </div>

                <Separator />

                {/* เลือกระดับความเผ็ด */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label className="font-extrabold text-sm text-stone-800 flex items-center gap-1.5">
                      <Flame className="w-4 h-4 text-[#FF5A1F]" />
                      เลือกระดับความเผ็ด
                    </Label>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full font-extrabold bg-orange-100 text-[#FF5A1F]">
                      เลือก 1 ข้อ
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {SPICY_OPTIONS.map(({ level, chilies, hint }) => {
                      const selected = modalSpicy === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setModalSpicy(level)}
                          className={`p-3 rounded-2xl border text-left transition-all flex items-center justify-between ${
                            selected
                              ? 'border-[#FF5A1F] bg-orange-50/80 ring-1 ring-[#FF5A1F]'
                              : 'border-stone-200 hover:border-orange-200 bg-white'
                          }`}
                        >
                          <div>
                            <p
                              className={`text-sm font-extrabold ${
                                selected ? 'text-[#FF5A1F]' : 'text-stone-800'
                              }`}
                            >
                              {level}
                            </p>
                            <p className="text-[11px] text-stone-400">
                              {chilies === 0
                                ? hint
                                : `${'🌶️'.repeat(chilies)} ${hint}`}
                            </p>
                          </div>
                          {selected && (
                            <span className="w-5 h-5 rounded-full bg-[#FF5A1F] text-white flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* โน้ตเพิ่มเติม + แท็กด่วน */}
                <div className="space-y-2">
                  <Label htmlFor="menu-note" className="font-extrabold text-sm text-stone-800">
                    โน้ตเพิ่มเติมถึงครัว (ไม่บังคับ)
                  </Label>
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {QUICK_NOTES.map((tag) => {
                      const active = modalNote.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleQuickNote(tag)}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                            active
                              ? 'bg-[#FF5A1F] text-white border-[#FF5A1F]'
                              : 'bg-orange-50/60 text-stone-600 border-orange-200/80 hover:bg-orange-100'
                          }`}
                        >
                          + {tag}
                        </button>
                      );
                    })}
                  </div>
                  <Input
                    id="menu-note"
                    type="text"
                    placeholder="ระบุรายละเอียดเพิ่มเติม เช่น แยกน้ำซุป..."
                    value={modalNote}
                    onChange={(e) => setModalNote(e.target.value)}
                    className="rounded-xl bg-stone-50"
                  />
                </div>

                {/* แถบปุ่มเพิ่มลงตะกร้าด้านล่างสุด */}
                <div className="flex items-center gap-3 pt-2">
                  <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-2xl p-1.5">
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                      className="w-9 h-9 rounded-xl bg-white text-[#FF5A1F] shadow-sm flex items-center justify-center"
                    >
                      <Minus className="w-4 h-4 stroke-[2.5]" />
                    </button>
                    <span className="w-6 text-center text-base font-extrabold text-stone-900">
                      {modalQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => q + 1)}
                      className="w-9 h-9 rounded-xl bg-[#FF5A1F] text-white shadow-sm flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>

                  <Button
                    type="button"
                    onClick={handleConfirmAdd}
                    className="flex-1 h-12 rounded-2xl bg-gradient-to-r from-[#FF5A1F] to-[#FF8A00] hover:from-[#E64A10] hover:to-[#F07800] text-white font-extrabold text-sm shadow-md"
                  >
                    เพิ่มลงตะกร้า • ฿
                    {(activeMenu.price * modalQty).toLocaleString()}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* 6. Bottom Sheet ตะกร้าสินค้า */}
      <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
        <SheetContent
          side="bottom"
          className="max-w-[480px] mx-auto rounded-t-3xl p-0 bg-white max-h-[90vh] flex flex-col"
        >
          <div className="pt-2.5 pb-1 flex justify-center">
            <span className="w-10 h-1.5 rounded-full bg-stone-200" />
          </div>

          <SheetHeader className="px-5 pt-1 pb-3 text-left">
            <div className="flex items-center justify-between pr-6">
              <div>
                <SheetTitle className="text-lg font-extrabold flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#FF5A1F]" />
                  ตะกร้าโต๊ะ {displayTableLabel}
                </SheetTitle>
                <SheetDescription className="text-xs">
                  ตรวจสอบรายการอาหารและระดับความเผ็ดก่อนส่งเข้าครัว
                </SheetDescription>
              </div>
              <Badge className="bg-amber-400 hover:bg-amber-400 text-stone-950 font-extrabold">
                {totalItems} จาน
              </Badge>
            </div>
          </SheetHeader>

          <Separator />

          <div className="px-5 py-4 space-y-4 overflow-y-auto">
            <ScrollArea className="max-h-[38vh] pr-2">
              <ul className="divide-y divide-orange-100">
                {cart.map((item) => (
                  <li
                    key={item.cartKey}
                    className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-extrabold text-stone-900 leading-snug">
                        {item.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-orange-100 text-[#FF5A1F]">
                          {item.spicyLevel}
                        </span>
                        {item.note && (
                          <span className="text-xs text-stone-500">
                            • {item.note}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-extrabold text-[#FF5A1F] pt-0.5">
                        ฿{(item.unitPrice * item.quantity).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 bg-orange-50 border border-orange-200/70 rounded-xl p-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartItemQty(item.cartKey, -1)}
                        className="w-6 h-6 rounded-lg bg-white text-[#FF5A1F] flex items-center justify-center shadow-sm"
                      >
                        <Minus className="w-3 h-3 stroke-[2.5]" />
                      </button>
                      <span className="w-5 text-center text-xs font-extrabold text-stone-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartItemQty(item.cartKey, 1)}
                        className="w-6 h-6 rounded-lg bg-[#FF5A1F] text-white flex items-center justify-center shadow-sm"
                      >
                        <Plus className="w-3 h-3 stroke-[2.5]" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </ScrollArea>

            <Separator />

            <div className="space-y-1.5">
              <Label htmlFor="customer-name" className="text-xs font-extrabold text-stone-700">
                ชื่อผู้สั่ง (ไม่บังคับ)
              </Label>
              <Input
                id="customer-name"
                type="text"
                placeholder="เช่น คุณบีม, โต๊ะริมหน้าต่าง"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="rounded-xl bg-stone-50"
              />
            </div>

            <div className="rounded-2xl bg-orange-50/80 border border-orange-200/70 p-3.5 flex items-center justify-between">
              <span className="text-sm font-extrabold text-stone-800">
                ยอดรวมทั้งหมด
              </span>
              <span className="text-2xl font-extrabold text-[#FF5A1F]">
                ฿{totalAmount.toLocaleString()}
              </span>
            </div>

            {errorMessage && (
              <Alert variant="destructive" className="py-2">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">{errorMessage}</AlertDescription>
              </Alert>
            )}

            <Button
              type="button"
              onClick={submitOrder}
              disabled={isSubmitting || cart.length === 0}
              className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#FF5A1F] to-[#FF8A00] hover:from-[#E64A10] hover:to-[#F07800] text-white font-extrabold text-sm shadow-lg"
            >
              {isSubmitting ? 'กำลังส่งออเดอร์เข้าครัว...' : 'ยืนยันส่งออเดอร์เข้าครัว'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}