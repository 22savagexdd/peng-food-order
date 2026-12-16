import OrderStatusClient from './OrderStatusClient';

export default async function OrderStatusPage({
  params,
}: {
  params: Promise<{ tableId: string; orderId: string }>;
}) {
  const { tableId, orderId } = await params;

  return (
    <div className="min-h-screen bg-stone-200/70 flex justify-center">
      <main className="w-full max-w-[480px] min-h-screen bg-[#FFFDF9] shadow-xl border-x border-orange-100/80 p-4">
        <OrderStatusClient
          tableNumber={decodeURIComponent(tableId)}
          orderId={decodeURIComponent(orderId)}
        />
      </main>
    </div>
  );
}