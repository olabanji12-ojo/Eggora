export interface EggProduct {
  id: string;
  name: string;
  unit: string;
  pricePerCrate: number;
  currency: 'NGN';
  description: string;
  image: string;
  heroImage: string;
  available: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  product: EggProduct;
  crates: number;
}

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export type OrderStatus =
  | 'AWAITING_PAYMENT'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type DeliveryMode = 'UNCONFIGURED' | 'FLAT' | 'ZONES';

export type DeliveryFeeStatus = 'UNCONFIGURED' | 'CONFIGURED';

export interface DeliveryZone {
  id: string;
  name: string;
  feeNgn: number;
}

export interface DeliveryConfig {
  mode: DeliveryMode;
  configured: boolean;
  flatFeeNgn: number | null;
  zones: DeliveryZone[];
  notice: string;
  updatedAt: string;
}

export interface CheckoutForm {
  fullName: string;
  phone: string;
  address: string;
  deliveryZoneId?: string;
}

export type FormErrors = Partial<Record<keyof CheckoutForm, string>>;

export interface CustomerDetails {
  fullName: string;
  phone: string;
  address: string;
}

export interface OrderRecord {
  reference: string;
  paymentReference: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  paymentMode: 'SIMULATED_PROTOTYPE' | 'PAYSTACK_TEST_SIMULATED';
  paymentNotice: string;
  customer: CustomerDetails;
  crates: number;
  productId: string;
  productName: string;
  unitLabel: string;
  unitPrice: number;
  subtotal: number;
  deliveryConfigured: boolean;
  deliveryFeeStatus: DeliveryFeeStatus;
  deliveryFee: number | null;
  deliveryZoneId?: string;
  deliveryZoneName?: string;
  deliveryNotice: string;
  totalAmount: number;
  currency: 'NGN';
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
}

export interface WebhookEventRecord {
  eventKey: string;
  eventType: string;
  reference: string;
  processedAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  passwordHash: string;
  role: 'OWNER';
  createdAt: string;
}

export interface AdminSession {
  adminId: string;
  email: string;
  role: 'OWNER';
  signedInAt: string;
}

export interface DashboardSummary {
  totalOrders: number;
  paidOrders: number;
  pendingPayments: number;
  awaitingFulfilment: number;
  confirmedRevenue: number;
  currency: 'NGN';
}

export interface OrderFilter {
  search?: string;
  paymentStatus?: PaymentStatus | 'ALL';
  orderStatus?: OrderStatus | 'ALL';
}

export interface CreateOrderInput {
  fullName: string;
  phone: string;
  address: string;
  crates: number;
  deliveryZoneId?: string;
}

export interface EggoraTemporaryDB {
  version: number;
  productsById: Record<string, EggProduct>;
  ordersByRef: Record<string, OrderRecord>;
  orderRefsByPayRef: Record<string, string>;
  webhookEventsByKey: Record<string, WebhookEventRecord>;
  deliveryConfig: DeliveryConfig;
  adminUsersByEmail: Record<string, AdminUser>;
  activeAdminSession: AdminSession | null;
}
