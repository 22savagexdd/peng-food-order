'use client';

import { useEffect, useState, useCallback, ComponentType } from 'react';
import Link from 'next/link';
import {
  Receipt,
  ChefHat,
  UtensilsCrossed,
  Wallet,
  CheckCircle2,
  RefreshCw,
  Plus,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import { OrderStatusCode, OrderStatusDetail } from '@/types/food';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';

interface Props {
  tableNumber: string;
  orderId: string;
}

const ORDER_STEPS: {
  code: OrderStatusCode;
  title: string;
  description: string;
  Icon: ComponentType<{ className?: string }>;
}[] = [
  {
    code: 'SO',
    title: 'ส่งออเดอร์เข้าครัวแล้ว',
    description: 'ระบบได้รับรายการอาหารของโต๊ะคุณเรียบร้อย',
    Icon: Receipt,
  },
  {
    code: 'DO',
    title: 'เชฟกำลังปรุงอาหาร',
    description: 'ครัวกำลังจัดเตรียมและปรุงอาหารตามออเดอร์',
    Icon: ChefHat,
  },
  {
    code: 'FN',
    title: 'เสิร์ฟครบทุกรายการ',
    description: 'อาหารเสิร์ฟครบเรียบร้อย ขอให้อร่อยครับ',
    Icon: UtensilsCrossed,
  },
  {
    code: 'MN',
    title: 'กำลังดำเนินการเช็กบิล',
    description: 'พนักงานกำลังตรวจสอบยอดชำระของโต๊ะคุณ',
    Icon: Wallet,
  },
  {
    code: 'PD',
    title: 'ชำระเงินเสร็จสมบูรณ์',
    description: 'ขอบคุณที่ใช้บริการครับ',
    Icon: CheckCircle2,
  },
];

export default function OrderStatusClient({ tableNumber, orderId }: Props) {
  const [detail, setDetail] = useState<OrderStatusDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        cache: 'no-store',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'ดึงสถานะไม่สำเร็จ');
      }

      setDetail(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ');
    } finally {
      setIsLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    fetchStatus();

    if (detail?.status === 'PD') return;

    const timer = setInterval(fetchStatus, 8000);
    return () => clearInterval(timer);
  }, [fetchStatus, detail?.status]);

  const currentStepIndex = detail
    ? Math.max(
        0,
        ORDER_STEPS.findIndex((s) => s.code === detail.status)
      )
    : 0;

  const activeStep = ORDER_STEPS[currentStepIndex];
  const isPaid = detail?.status === 'PD';
  const progressPercent = ((currentStepIndex + 1) / ORDER_STEPS.length) * 100;

  return (
    <div className="space-y-4 pb-8">
      {/* ปุ่มกลับหน้าเมนู */}
      <div className="flex items-center justify-between">
        <Link
          href={`/order/${encodeURIComponent(tableNumber)}`}
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-stone-600 hover:text-[#FF5A1F] bg-white px-3 py-2 rounded-xl border border-orange-100 shadow-sm"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          กลับไปหน้าเมนู
        </Link>

        <Badge className="px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-400 text-stone-950 font-extrabold text-xs">
          โต๊ะ {tableNumber}
        </Badge>
      </div>

      {/* การ์ดสถานะหลัก */}
      <div className="bg-white rounded-3xl border border-orange-100 shadow-md overflow-hidden">
        <div className="bg-gradient-to-r from-[#FF5A1F] to-[#FF8A00] text-white p-5">
          <p className="text-xs text-white/85 font-semibold">หมายเลขออเดอร์</p>
          <h1 className="text-3xl font-extrabold tracking-tight mt-0.5">
            #{orderId}
          </h1>

          {detail && (
            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-amber-200">{activeStep.title}</span>
                <span>
                  {currentStepIndex + 1} / {ORDER_STEPS.length}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-black/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#FFB800] transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="p-5 space-y-6">
          {isLoading && (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isLoading && error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>ไม่สามารถโหลดสถานะได้</AlertTitle>
              <AlertDescription className="space-y-2 mt-1">
                <p className="text-xs">{error}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={fetchStatus}
                >
                  ลองโหลดใหม่อีกครั้ง
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {!isLoading && detail && (
            <>
              <ol className="relative ml-4 border-l-2 border-orange-100 space-y-6">
                {ORDER_STEPS.map((step, index) => {
                  const isDone = index <= currentStepIndex;
                  const isCurrent = index === currentStepIndex;
                  const StepIcon = step.Icon;

                  return (
                    <li key={step.code} className="ml-7">
                      <span
                        className={`absolute -left-[21px] flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all ${
                          isDone
                            ? 'bg-[#FF5A1F] border-[#FF5A1F] text-white shadow-sm'
                            : 'bg-white border-stone-200 text-stone-400'
                        } ${isCurrent && !isPaid ? 'ring-4 ring-orange-500/20' : ''}`}
                      >
                        <StepIcon className="w-4 h-4" />
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          className={`text-sm font-extrabold ${
                            isDone ? 'text-stone-900' : 'text-stone-400'
                          }`}
                        >
                          {step.title}
                        </h2>
                        {isCurrent && (
                          <Badge
                            className={
                              isPaid
                                ? 'bg-emerald-500 text-white text-[10px]'
                                : 'bg-[#FFB800] hover:bg-[#FFB800] text-stone-950 font-extrabold text-[10px]'
                            }
                          >
                            {isPaid ? 'เรียบร้อย' : 'กำลังดำเนินการ'}
                          </Badge>
                        )}
                      </div>

                      <p
                        className={`text-xs mt-0.5 ${
                          isDone ? 'text-stone-600' : 'text-stone-400'
                        }`}
                      >
                        {step.description}
                      </p>
                    </li>
                  );
                })}
              </ol>

              {detail.totalPrice !== undefined && (
                <div className="rounded-2xl bg-orange-50/80 border border-orange-200/70 p-4 flex items-center justify-between">
                  <span className="text-sm font-extrabold text-stone-700">
                    ยอดรวมบิลปัจจุบัน
                  </span>
                  <span className="text-2xl font-extrabold text-[#FF5A1F]">
                    ฿{detail.totalPrice.toLocaleString()}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        <Separator />

        <div className="p-4 bg-orange-50/40 space-y-3">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>
              {isPaid ? 'ชำระเงินเรียบร้อยแล้ว' : 'อัปเดตอัตโนมัติทุก 8 วินาที'}
            </span>
            <button
              type="button"
              onClick={fetchStatus}
              className="inline-flex items-center gap-1 text-[#FF5A1F] font-extrabold hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              รีเฟรช
            </button>
          </div>

          <Button
            asChild
            className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#FF5A1F] to-[#FF8A00] hover:from-[#E64A10] hover:to-[#F07800] text-white font-extrabold shadow-md"
          >
            <Link href={`/order/${encodeURIComponent(tableNumber)}`}>
              <Plus className="w-4 h-4 mr-1.5 stroke-[2.5]" />
              สั่งอาหารเพิ่มเติม
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}