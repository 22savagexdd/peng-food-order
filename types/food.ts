export type SpicyLevel = 'ไม่เผ็ด' | 'เผ็ดน้อย' | 'เผ็ดปกติ' | 'เผ็ดมาก';

export type OrderStatusCode = 'SO' | 'DO' | 'FN' | 'MN' | 'PD';

export interface CategoryItem {
  id: number;
  name: string;
}

export interface MenuItem {
  id: number;
  categoryId: number;
  categoryName: string;
  name: string;
  price: number;
  imageUrl?: string;
  isAvailable: boolean;
}

export interface TableInfo {
  id: number;
  tableNumber: number;
  qrTable: string;
  status: 'AV' | 'UN';
  seat: number;
}

export interface CartItem {
  cartKey: string;
  menuId: number;
  name: string;
  unitPrice: number;
  spicyLevel: SpicyLevel;
  note: string;
  quantity: number;
}

export interface OrderStatusDetail {
  orderId: string;
  tableNumber: string;
  status: OrderStatusCode;
  updatedAt: string;
  totalPrice?: number;
}