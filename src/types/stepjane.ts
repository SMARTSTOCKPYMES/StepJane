export type UserRole = 'customer' | 'coordinator';

export type OrderStatus =
  | 'pendiente_pago'
  | 'pago_verificado'
  | 'en_preparacion'
  | 'en_camino'
  | 'entregado'
  | 'cancelado';

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  benefits: string;
  usageGuide: string;
  imageUrl: string;
  isPublic: boolean;
  updatedAt: string;
}

export interface ComboDefinition {
  id: 'baby' | 'princess' | 'beautiful' | 'big-beautiful' | 'big-girl';
  name: string;
  price: number;
  requiredCount: number;
  bonusItems: string[];
  tagline: string;
  highlight: string;
}

export interface ComboCartItem {
  kind: 'combo';
  cartItemId: string;
  comboId: ComboDefinition['id'];
  comboName: string;
  unitPrice: number;
  selectedProducts: { productId: string; name: string; qty: number }[];
  bonusItems: string[];
}

export interface SingleProductCartItem {
  kind: 'product';
  cartItemId: string;
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
  imageUrl: string;
}

export type CartItem = ComboCartItem | SingleProductCartItem;

export interface UserProfile {
  uid: string;
  username: string;
  fullName: string;
  cedula: string;
  phone: string;
  email: string;
  address: string;
  birthday: string;
  role: UserRole;
  loyaltyPoints: number;
  referralCode: string;
  referredBy?: string;
  cardNumber: string;
  createdAt: string;
}

export interface OrderInvoice {
  fullName: string;
  cedula: string;
  phone: string;
  email: string;
  address: string;
  paymentMethod: 'transferencia';
}

export interface OrderReview {
  id: string;
  rating: number;
  comment: string;
  tipAmount: number;
  createdAt: string;
}

export interface Order {
  id: string;
  orderCode: string;
  ownerId: string;
  ownerEmail: string;
  items: CartItem[];
  invoice: OrderInvoice;
  subtotal: number;
  discountAmount: number;
  taxableBase: number;
  iva15: number;
  shippingCost: number;
  tipAmount: number;
  total: number;
  status: OrderStatus;
  deliveryLat: number;
  deliveryLng: number;
  driverLat: number;
  driverLng: number;
  driverName: string;
  estimatedWindow: string;
  review?: OrderReview;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  senderRole: 'customer' | 'driver' | 'coordinator';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  targetUid: string;
  targetRole: 'customer' | 'coordinator' | 'all';
  title: string;
  body: string;
  orderCode?: string;
  read: boolean;
  createdAt: string;
}

export interface PromotionDay {
  id: string;
  dayName: string;
  title: string;
  benefit: string;
  discountCode: string;
  discountPercent: number;
}
