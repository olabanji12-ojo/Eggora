import type {
  AdminSession,
  AdminUser,
  CreateOrderInput,
  DashboardSummary,
  DeliveryConfig,
  DeliveryMode,
  DeliveryZone,
  EggProduct,
  EggoraTemporaryDB,
  OrderFilter,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
} from '../types';
import {
  DEFAULT_PRODUCT_ID,
  PRODUCT_MEDIA,
  UNCONFIGURED_DELIVERY_NOTICE,
  createDefaultDeliveryConfig,
  createDefaultProduct,
} from '../data/product';

export const EGGORA_STORAGE_KEY = 'eggora_prototype_db_v1';

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorageBackend implements StorageBackend {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

export class StoreError extends Error {
  readonly code: 'VALIDATION_ERROR' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'UNAVAILABLE' | 'INVALID_TRANSITION';

  constructor(
    code: 'VALIDATION_ERROR' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'UNAVAILABLE' | 'INVALID_TRANSITION',
    message: string,
  ) {
    super(message);
    this.name = 'StoreError';
    this.code = code;
  }
}

export interface DeliveryCalculation {
  configured: boolean;
  feeStatus: 'UNCONFIGURED' | 'CONFIGURED';
  deliveryFee: number | null;
  zoneId?: string;
  zoneName?: string;
  notice: string;
}

export interface PaymentVerificationResult {
  order: OrderRecord;
  idempotent: boolean;
}

const VALID_ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  'AWAITING_PAYMENT',
  'CONFIRMED',
  'PROCESSING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

const UNPAID_ALLOWED_ORDER_STATUSES = new Set<OrderStatus>(['AWAITING_PAYMENT', 'CANCELLED']);

function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function getDefaultStorageBackend(): StorageBackend {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return new MemoryStorageBackend();
}

function createInitialDB(nowIso = new Date().toISOString()): EggoraTemporaryDB {
  const defaultProduct = createDefaultProduct(nowIso);
  return {
    version: 1,
    productsById: {
      [defaultProduct.id]: defaultProduct,
    },
    ordersByRef: {},
    orderRefsByPayRef: {},
    webhookEventsByKey: {},
    deliveryConfig: createDefaultDeliveryConfig(nowIso),
    adminUsersByEmail: {},
    activeAdminSession: null,
  };
}

function generateUniqueCode(existingMap: Record<string, unknown>, prefix: string): string {
  for (let i = 0; i < 100; i += 1) {
    let digits = '';
    if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      globalThis.crypto.getRandomValues(buf);
      digits = String(100000 + (buf[0] % 900000));
    } else {
      digits = String(Math.floor(100000 + Math.random() * 900000));
    }
    const candidate = `${prefix}-${digits}`;
    if (!(candidate in existingMap)) {
      return candidate;
    }
  }
  return `${prefix}-${Date.now().toString().slice(-6)}`;
}

export async function hashPassword(password: string): Promise<string> {
  const input = `eggora-proto-salt-v1:${password}`;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic digest only when SubtleCrypto is absent in restricted contexts
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export class EggoraStore {
  private backend: StorageBackend;
  private listeners = new Set<() => void>();
  private dbCache: EggoraTemporaryDB | null = null;

  constructor(backend?: StorageBackend) {
    this.backend = backend ?? getDefaultStorageBackend();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        if (event.key === EGGORA_STORAGE_KEY) {
          this.dbCache = null;
          this.emit();
        }
      });
    }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private readDB(): EggoraTemporaryDB {
    if (this.dbCache) {
      return this.dbCache;
    }
    const raw = this.backend.getItem(EGGORA_STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialDB();
      this.writeDB(fresh, false);
      return fresh;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<EggoraTemporaryDB>;
      const fallback = createInitialDB();
      const mergedProduct = parsed.productsById?.[DEFAULT_PRODUCT_ID]
        ? {
            ...fallback.productsById[DEFAULT_PRODUCT_ID],
            ...parsed.productsById[DEFAULT_PRODUCT_ID],
            image: PRODUCT_MEDIA.image,
            heroImage: PRODUCT_MEDIA.heroImage,
          }
        : fallback.productsById[DEFAULT_PRODUCT_ID];

      const hydrated: EggoraTemporaryDB = {
        version: 1,
        productsById: {
          [DEFAULT_PRODUCT_ID]: mergedProduct,
        },
        ordersByRef: parsed.ordersByRef ?? {},
        orderRefsByPayRef: parsed.orderRefsByPayRef ?? {},
        webhookEventsByKey: parsed.webhookEventsByKey ?? {},
        deliveryConfig: parsed.deliveryConfig ?? fallback.deliveryConfig,
        adminUsersByEmail: parsed.adminUsersByEmail ?? {},
        activeAdminSession: parsed.activeAdminSession ?? null,
      };
      this.dbCache = hydrated;
      return hydrated;
    } catch {
      const fresh = createInitialDB();
      this.writeDB(fresh, false);
      return fresh;
    }
  }

  private writeDB(nextDb: EggoraTemporaryDB, notify = true): void {
    this.dbCache = nextDb;
    this.backend.setItem(EGGORA_STORAGE_KEY, JSON.stringify(nextDb));
    if (notify) {
      this.emit();
    }
  }

  // Force reload from underlying storage backend (useful for sync checks)
  refresh(): void {
    this.dbCache = null;
    this.emit();
  }

  getStateSignature(): string {
    const db = this.readDB();
    const orderKeys = Object.keys(db.ordersByRef);
    let latestOrderUpdate = '';
    for (const key of orderKeys) {
      const updated = db.ordersByRef[key]?.updatedAt ?? '';
      if (updated > latestOrderUpdate) {
        latestOrderUpdate = updated;
      }
    }
    const product = db.productsById[DEFAULT_PRODUCT_ID];
    return JSON.stringify({
      p: product?.updatedAt ?? '',
      d: db.deliveryConfig.updatedAt,
      oc: orderKeys.length,
      ou: latestOrderUpdate,
      a: db.activeAdminSession?.signedInAt ?? '',
      ha: Object.keys(db.adminUsersByEmail).length,
    });
  }

  // Public Storefront Read Operations
  getProduct(): EggProduct {
    const db = this.readDB();
    return cloneValue(db.productsById[DEFAULT_PRODUCT_ID]);
  }

  getDeliveryConfig(): DeliveryConfig {
    const db = this.readDB();
    return cloneValue(db.deliveryConfig);
  }

  calculateDeliveryFee(deliveryZoneId?: string): DeliveryCalculation {
    const config = this.readDB().deliveryConfig;

    if (config.mode === 'UNCONFIGURED' || !config.configured) {
      return {
        configured: false,
        feeStatus: 'UNCONFIGURED',
        deliveryFee: null,
        notice: UNCONFIGURED_DELIVERY_NOTICE,
      };
    }

    if (config.mode === 'FLAT') {
      const fee = config.flatFeeNgn;
      if (fee === null || !Number.isFinite(fee) || fee < 0) {
        return {
          configured: false,
          feeStatus: 'UNCONFIGURED',
          deliveryFee: null,
          notice: UNCONFIGURED_DELIVERY_NOTICE,
        };
      }
      return {
        configured: true,
        feeStatus: 'CONFIGURED',
        deliveryFee: fee,
        notice: `Flat delivery rate configured across supported areas.`,
      };
    }

    // ZONES mode
    const trimmedZoneId = (deliveryZoneId ?? '').trim();
    const matchedZone = config.zones.find((zone) => zone.id === trimmedZoneId);
    if (!matchedZone) {
      throw new StoreError('VALIDATION_ERROR', 'Please choose a delivery area from the configured zones.');
    }

    return {
      configured: true,
      feeStatus: 'CONFIGURED',
      deliveryFee: matchedZone.feeNgn,
      zoneId: matchedZone.id,
      zoneName: matchedZone.name,
      notice: `Delivery rate applied for ${matchedZone.name}.`,
    };
  }

  // Customer Order Creation (Authoritative pricing & server-style validation)
  createOrder(input: CreateOrderInput): OrderRecord {
    const db = cloneValue(this.readDB());
    const product = db.productsById[DEFAULT_PRODUCT_ID];

    if (!product || !product.available) {
      throw new StoreError('UNAVAILABLE', 'Fresh Chicken Eggs are currently paused for ordering.');
    }

    const fullName = (input.fullName ?? '').trim();
    const phone = (input.phone ?? '').trim();
    const address = (input.address ?? '').trim();
    const crates = Number(input.crates);

    if (fullName.length < 2) {
      throw new StoreError('VALIDATION_ERROR', 'Please enter your full name so we know who to ask for.');
    }

    const digitsOnly = phone.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      throw new StoreError('VALIDATION_ERROR', 'Please share a reachable phone number for order updates.');
    }

    if (address.length < 6) {
      throw new StoreError(
        'VALIDATION_ERROR',
        'Please enter your delivery address with enough street detail.',
      );
    }

    if (!Number.isInteger(crates) || crates < 1 || crates > 500) {
      throw new StoreError('VALIDATION_ERROR', 'Crate quantity must be a whole number between 1 and 500.');
    }

    const delivery = this.calculateDeliveryFee(input.deliveryZoneId);
    const subtotal = crates * product.pricePerCrate;
    const totalAmount =
      delivery.configured && delivery.deliveryFee !== null ? subtotal + delivery.deliveryFee : subtotal;

    const reference = generateUniqueCode(db.ordersByRef, 'EGG');
    const paymentReference = generateUniqueCode(db.orderRefsByPayRef, 'PAY');
    const nowIso = new Date().toISOString();

    const order: OrderRecord = {
      reference,
      paymentReference,
      paymentStatus: 'PENDING',
      orderStatus: 'AWAITING_PAYMENT',
      paymentMode: 'SIMULATED_PROTOTYPE',
      paymentNotice:
        'Prototype payment mode — no real Paystack transaction or live card charge has occurred.',
      customer: {
        fullName,
        phone,
        address,
      },
      crates,
      productId: product.id,
      productName: product.name,
      unitLabel: product.unit,
      unitPrice: product.pricePerCrate,
      subtotal,
      deliveryConfigured: delivery.configured,
      deliveryFeeStatus: delivery.feeStatus,
      deliveryFee: delivery.deliveryFee,
      deliveryZoneId: delivery.zoneId,
      deliveryZoneName: delivery.zoneName,
      deliveryNotice: delivery.notice,
      totalAmount,
      currency: 'NGN',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.ordersByRef[reference] = order;
    db.orderRefsByPayRef[paymentReference] = reference;
    this.writeDB(db);
    return cloneValue(order);
  }

  getOrderByReference(referenceOrPayRef: string): OrderRecord | null {
    const db = this.readDB();
    const key = referenceOrPayRef.trim();
    const direct = db.ordersByRef[key];
    if (direct) return cloneValue(direct);
    const mappedRef = db.orderRefsByPayRef[key];
    if (mappedRef && db.ordersByRef[mappedRef]) {
      return cloneValue(db.ordersByRef[mappedRef]);
    }
    return null;
  }

  // Simulated idempotent payment verification & webhook event tracking
  verifySimulatedPayment(
    referenceOrPayRef: string,
    outcome: Extract<PaymentStatus, 'PAID' | 'FAILED'>,
    webhookEventKey?: string,
  ): PaymentVerificationResult {
    const db = cloneValue(this.readDB());
    const key = referenceOrPayRef.trim();
    const orderRef = db.ordersByRef[key] ? key : db.orderRefsByPayRef[key];

    if (!orderRef || !db.ordersByRef[orderRef]) {
      throw new StoreError('NOT_FOUND', `Order ${key} was not found in temporary storage.`);
    }

    if (webhookEventKey && db.webhookEventsByKey[webhookEventKey]) {
      return {
        order: cloneValue(db.ordersByRef[orderRef]),
        idempotent: true,
      };
    }

    const order = db.ordersByRef[orderRef];
    const nowIso = new Date().toISOString();

    if (outcome === 'FAILED') {
      if (order.paymentStatus === 'PAID') {
        return {
          order: cloneValue(order),
          idempotent: true,
        };
      }
      order.paymentStatus = 'FAILED';
      order.paymentMode = 'SIMULATED_PROTOTYPE';
      order.paymentNotice =
        'Simulated prototype payment did not complete. No real charge occurred; you can retry payment anytime.';
      order.updatedAt = nowIso;
    } else {
      const alreadyPaid = order.paymentStatus === 'PAID';
      order.paymentStatus = 'PAID';
      if (!order.paidAt) {
        order.paidAt = nowIso;
      }
      if (order.orderStatus === 'AWAITING_PAYMENT') {
        order.orderStatus = 'CONFIRMED';
      }
      order.paymentMode = 'SIMULATED_PROTOTYPE';
      order.paymentNotice =
        'Simulated Payment (Prototype) — verified inside temporary browser storage. No real card or bank charge occurred.';
      order.updatedAt = nowIso;

      if (webhookEventKey) {
        db.webhookEventsByKey[webhookEventKey] = {
          eventKey: webhookEventKey,
          eventType: 'charge.success.prototype',
          reference: order.paymentReference,
          processedAt: nowIso,
        };
      }

      if (alreadyPaid && !webhookEventKey) {
        this.writeDB(db);
        return {
          order: cloneValue(order),
          idempotent: true,
        };
      }
    }

    if (outcome === 'FAILED' && webhookEventKey) {
      db.webhookEventsByKey[webhookEventKey] = {
        eventKey: webhookEventKey,
        eventType: 'charge.failed.prototype',
        reference: order.paymentReference,
        processedAt: nowIso,
      };
    }

    db.ordersByRef[orderRef] = order;
    this.writeDB(db);
    return {
      order: cloneValue(order),
      idempotent: false,
    };
  }

  // Prototype Admin Auth (uses hashed passcodes inside temporary storage)
  hasAdminAccount(): boolean {
    const db = this.readDB();
    return Object.keys(db.adminUsersByEmail).length > 0;
  }

  getActiveAdminSession(): AdminSession | null {
    const db = this.readDB();
    return db.activeAdminSession ? cloneValue(db.activeAdminSession) : null;
  }

  async registerPrototypeAdmin(email: string, password: string): Promise<AdminSession> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new StoreError('VALIDATION_ERROR', 'Please enter a valid admin email address.');
    }
    if (password.length < 6) {
      throw new StoreError('VALIDATION_ERROR', 'Prototype admin passcode must be at least 6 characters.');
    }

    const db = cloneValue(this.readDB());
    if (Object.keys(db.adminUsersByEmail).length > 0) {
      throw new StoreError(
        'VALIDATION_ERROR',
        'A prototype admin account already exists in temporary storage. Please sign in instead.',
      );
    }

    const nowIso = new Date().toISOString();
    const passwordHash = await hashPassword(password);
    const adminUser: AdminUser = {
      id: generateUniqueCode(db.adminUsersByEmail, 'ADM'),
      email: cleanEmail,
      passwordHash,
      role: 'OWNER',
      createdAt: nowIso,
    };

    const session: AdminSession = {
      adminId: adminUser.id,
      email: adminUser.email,
      role: adminUser.role,
      signedInAt: nowIso,
    };

    db.adminUsersByEmail[cleanEmail] = adminUser;
    db.activeAdminSession = session;
    this.writeDB(db);
    return cloneValue(session);
  }

  async loginAdmin(
    email: string,
    password: string,
    envAdmin?: { email?: string; passcode?: string },
  ): Promise<AdminSession> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new StoreError('VALIDATION_ERROR', 'Enter both your admin email and passcode.');
    }

    const db = cloneValue(this.readDB());
    const passwordHash = await hashPassword(password);
    const existingAdmin = db.adminUsersByEmail[cleanEmail];

    if (existingAdmin) {
      if (existingAdmin.passwordHash !== passwordHash) {
        throw new StoreError('UNAUTHORIZED', 'Invalid admin email or passcode.');
      }
      const session: AdminSession = {
        adminId: existingAdmin.id,
        email: existingAdmin.email,
        role: existingAdmin.role,
        signedInAt: new Date().toISOString(),
      };
      db.activeAdminSession = session;
      this.writeDB(db);
      return cloneValue(session);
    }

    // Optional Vite env-configured admin credentials
    const configuredEmail = (envAdmin?.email ?? '').trim().toLowerCase();
    const configuredPass = envAdmin?.passcode ?? '';
    if (configuredEmail && configuredPass && cleanEmail === configuredEmail) {
      const expectedHash = await hashPassword(configuredPass);
      if (passwordHash === expectedHash) {
        const nowIso = new Date().toISOString();
        const adminUser: AdminUser = {
          id: 'ADM-ENV-OWNER',
          email: configuredEmail,
          passwordHash: expectedHash,
          role: 'OWNER',
          createdAt: nowIso,
        };
        const session: AdminSession = {
          adminId: adminUser.id,
          email: adminUser.email,
          role: adminUser.role,
          signedInAt: nowIso,
        };
        db.adminUsersByEmail[configuredEmail] = adminUser;
        db.activeAdminSession = session;
        this.writeDB(db);
        return cloneValue(session);
      }
    }

    throw new StoreError('UNAUTHORIZED', 'Invalid admin email or passcode.');
  }

  logoutAdmin(): void {
    const db = cloneValue(this.readDB());
    db.activeAdminSession = null;
    this.writeDB(db);
  }

  private requireAdminSession(db: EggoraTemporaryDB): AdminSession {
    if (!db.activeAdminSession) {
      throw new StoreError('UNAUTHORIZED', 'Admin authentication is required.');
    }
    return db.activeAdminSession;
  }

  // Protected Admin Dashboard Operations
  getDashboardSummary(): DashboardSummary {
    const db = this.readDB();
    this.requireAdminSession(db);

    const orders = Object.values(db.ordersByRef);
    let paidOrders = 0;
    let pendingPayments = 0;
    let awaitingFulfilment = 0;
    let confirmedRevenue = 0;

    for (const order of orders) {
      if (order.paymentStatus === 'PAID') {
        paidOrders += 1;
        confirmedRevenue += order.totalAmount;
        if (
          order.orderStatus === 'CONFIRMED' ||
          order.orderStatus === 'PROCESSING' ||
          order.orderStatus === 'OUT_FOR_DELIVERY'
        ) {
          awaitingFulfilment += 1;
        }
      } else if (order.paymentStatus === 'PENDING') {
        pendingPayments += 1;
      }
    }

    return {
      totalOrders: orders.length,
      paidOrders,
      pendingPayments,
      awaitingFulfilment,
      confirmedRevenue,
      currency: 'NGN',
    };
  }

  queryOrders(filter: OrderFilter = {}): OrderRecord[] {
    const db = this.readDB();
    this.requireAdminSession(db);

    const search = (filter.search ?? '').trim().toLowerCase();
    const payFilter = filter.paymentStatus ?? 'ALL';
    const orderFilter = filter.orderStatus ?? 'ALL';

    return Object.values(db.ordersByRef)
      .filter((order) => {
        if (payFilter !== 'ALL' && order.paymentStatus !== payFilter) {
          return false;
        }
        if (orderFilter !== 'ALL' && order.orderStatus !== orderFilter) {
          return false;
        }
        if (!search) {
          return true;
        }
        return (
          order.reference.toLowerCase().includes(search) ||
          order.paymentReference.toLowerCase().includes(search) ||
          order.customer.fullName.toLowerCase().includes(search) ||
          order.customer.phone.toLowerCase().includes(search) ||
          order.customer.address.toLowerCase().includes(search)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((order) => cloneValue(order));
  }

  getAdminOrder(reference: string): OrderRecord {
    const db = this.readDB();
    this.requireAdminSession(db);
    const order = db.ordersByRef[reference.trim()];
    if (!order) {
      throw new StoreError('NOT_FOUND', `Order ${reference} not found.`);
    }
    return cloneValue(order);
  }

  updateOrderFulfilmentStatus(reference: string, nextStatus: OrderStatus): OrderRecord {
    const db = cloneValue(this.readDB());
    this.requireAdminSession(db);

    if (!VALID_ORDER_STATUSES.includes(nextStatus)) {
      throw new StoreError('VALIDATION_ERROR', `Unsupported order status: ${nextStatus}`);
    }

    const order = db.ordersByRef[reference.trim()];
    if (!order) {
      throw new StoreError('NOT_FOUND', `Order ${reference} not found.`);
    }

    if (order.paymentStatus !== 'PAID' && !UNPAID_ALLOWED_ORDER_STATUSES.has(nextStatus)) {
      throw new StoreError(
        'INVALID_TRANSITION',
        `Cannot move an unpaid order (${order.paymentStatus}) to ${nextStatus}. Payment must be confirmed first.`,
      );
    }

    order.orderStatus = nextStatus;
    order.updatedAt = new Date().toISOString();
    db.ordersByRef[order.reference] = order;
    this.writeDB(db);
    return cloneValue(order);
  }

  updateProductConfig(updates: {
    pricePerCrate?: number;
    description?: string;
    available?: boolean;
  }): EggProduct {
    const db = cloneValue(this.readDB());
    this.requireAdminSession(db);

    const product = db.productsById[DEFAULT_PRODUCT_ID];
    if (updates.pricePerCrate !== undefined) {
      const price = Number(updates.pricePerCrate);
      if (!Number.isInteger(price) || price <= 0) {
        throw new StoreError('VALIDATION_ERROR', 'Price per crate must be a whole number above zero.');
      }
      product.pricePerCrate = price;
    }

    if (updates.description !== undefined) {
      const desc = updates.description.trim();
      if (desc.length < 10) {
        throw new StoreError('VALIDATION_ERROR', 'Product description is too short.');
      }
      product.description = desc;
    }

    if (updates.available !== undefined) {
      product.available = Boolean(updates.available);
    }

    product.updatedAt = new Date().toISOString();
    db.productsById[DEFAULT_PRODUCT_ID] = product;
    this.writeDB(db);
    return cloneValue(product);
  }

  updateDeliveryConfig(input: {
    mode: DeliveryMode;
    flatFeeNgn?: number | null;
    zones?: DeliveryZone[];
  }): DeliveryConfig {
    const db = cloneValue(this.readDB());
    this.requireAdminSession(db);

    const nowIso = new Date().toISOString();

    if (input.mode === 'UNCONFIGURED') {
      db.deliveryConfig = createDefaultDeliveryConfig(nowIso);
      this.writeDB(db);
      return cloneValue(db.deliveryConfig);
    }

    if (input.mode === 'FLAT') {
      const fee = Number(input.flatFeeNgn);
      if (!Number.isInteger(fee) || fee < 0) {
        throw new StoreError('VALIDATION_ERROR', 'Flat delivery fee must be a valid whole Naira amount.');
      }
      db.deliveryConfig = {
        mode: 'FLAT',
        configured: true,
        flatFeeNgn: fee,
        zones: [],
        notice: `Flat delivery rate configured for all orders.`,
        updatedAt: nowIso,
      };
      this.writeDB(db);
      return cloneValue(db.deliveryConfig);
    }

    // ZONES mode
    const rawZones = input.zones ?? [];
    if (rawZones.length === 0) {
      throw new StoreError('VALIDATION_ERROR', 'Add at least one delivery zone before enabling zone pricing.');
    }

    const normalizedZones: DeliveryZone[] = rawZones.map((zone, idx) => {
      const name = zone.name.trim();
      const feeNgn = Number(zone.feeNgn);
      if (name.length < 2) {
        throw new StoreError('VALIDATION_ERROR', `Delivery zone #${idx + 1} needs a valid area name.`);
      }
      if (!Number.isInteger(feeNgn) || feeNgn < 0) {
        throw new StoreError('VALIDATION_ERROR', `Delivery fee for ${name} must be a whole number >= 0.`);
      }
      const id =
        (zone.id ?? '').trim() ||
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') ||
        `zone-${idx + 1}`;
      return { id, name, feeNgn };
    });

    db.deliveryConfig = {
      mode: 'ZONES',
      configured: true,
      flatFeeNgn: null,
      zones: normalizedZones,
      notice: 'Delivery fee depends on your selected delivery area.',
      updatedAt: nowIso,
    };
    this.writeDB(db);
    return cloneValue(db.deliveryConfig);
  }

  resetPrototypeStorage(): void {
    const db = createInitialDB();
    this.writeDB(db);
  }
}

export const eggoraStore = new EggoraStore();
