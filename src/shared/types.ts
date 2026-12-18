export type UserRole = 'student' | 'staff' | 'admin';

export type OrderStatus = 'Received' | 'Preparing' | 'Ready';

export const ORDER_STATUSES: readonly OrderStatus[] = ['Received', 'Preparing', 'Ready'];

export const MENU_CATEGORIES = [
  'South Indian',
  'Snacks',
  'Meals',
  'Combos',
  'Beverages',
] as const;

export type MenuCategory = (typeof MENU_CATEGORIES)[number];

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  rollNumber: string | null;
  createdAt: string;
}

export interface MenuItem {
  id: number;
  name: string;
  category: MenuCategory;
  description: string;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  prepTimeMin: number;
  imageUrl: string | null;
  createdAt: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  menuId: number | null;
  itemName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  tokenNumber: string;
  userId: number;
  customerName: string;
  customerRollNumber: string | null;
  totalAmount: number;
  status: OrderStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface CanteenStats {
  totalOrders: number;
  receivedCount: number;
  preparingCount: number;
  readyCount: number;
  totalRevenue: number;
  availableMenuCount: number;
  soldOutMenuCount: number;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export type RealtimeEvent =
  | { type: 'connected'; role: UserRole | 'guest' }
  | { type: 'order:created'; order: Order }
  | {
      type: 'order:status_updated';
      orderId: number;
      tokenNumber: string;
      status: OrderStatus;
      updatedAt: string;
      userId: number;
    }
  | { type: 'menu:created'; item: MenuItem }
  | { type: 'menu:updated'; item: MenuItem }
  | { type: 'menu:deleted'; id: number };

export const ALLOWED_IMAGE_PATHS = [
  '/src/assets/images/food_masala_dosa_1797612709172.jpg',
  '/src/assets/images/food_pav_bhaji_1797612707986.jpg',
  '/src/assets/images/food_chole_bhature_1797612707760.jpg',
  '/src/assets/images/food_samosa_chai_1797612707812.jpg',
  '/src/assets/images/food_veg_biryani_1797612709487.jpg',
] as const;

export const HERO_IMAGE_PATH = '/src/assets/images/canteen_hero_spread_1797612708038.jpg';

export function formatINR(amount: number): string {
  return `₹${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}
