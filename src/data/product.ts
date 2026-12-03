import heroEggsImg from '../assets/hero-eggs.png';
import productCrateImg from '../assets/product-crate.png';
import type { DeliveryConfig, EggProduct } from '../types';

export const DEFAULT_PRODUCT_ID = 'fresh-chicken-eggs';

export const INITIAL_CRATE_PRICE_NGN = 5500;

export const PRODUCT_MEDIA = {
  image: productCrateImg,
  heroImage: heroEggsImg,
} as const;

export const UNCONFIGURED_DELIVERY_NOTICE =
  'Delivery fees have not yet been configured. This total covers your egg crates only; delivery cost will be confirmed before dispatch.';

export function createDefaultProduct(nowIso = new Date().toISOString()): EggProduct {
  return {
    id: DEFAULT_PRODUCT_ID,
    name: 'Fresh Chicken Eggs',
    unit: 'One crate',
    pricePerCrate: INITIAL_CRATE_PRICE_NGN,
    currency: 'NGN',
    description:
      'Carefully selected fresh chicken eggs, packed cleanly by the crate so buying for home or stocked kitchens stays straightforward.',
    image: PRODUCT_MEDIA.image,
    heroImage: PRODUCT_MEDIA.heroImage,
    available: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function createDefaultDeliveryConfig(nowIso = new Date().toISOString()): DeliveryConfig {
  return {
    mode: 'UNCONFIGURED',
    configured: false,
    flatFeeNgn: null,
    zones: [],
    notice: UNCONFIGURED_DELIVERY_NOTICE,
    updatedAt: nowIso,
  };
}

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCrateCount(count: number): string {
  return `${count} ${count === 1 ? 'crate' : 'crates'}`;
}

export function formatOrderDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
