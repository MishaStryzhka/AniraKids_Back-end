import type { PaymentEntry } from '../services/payment.types';
import type { Types } from 'mongoose';

export type MoneyAmount = number;
export type DateOnlyString = string;

export interface ResolvedRentalPricing {
  rentalPrice: MoneyAmount;
  deposit: MoneyAmount;
}

export interface ReservationPricingTotals {
  subtotal: MoneyAmount;
  deposit: MoneyAmount;
  totalDue: MoneyAmount;
}

export const PRODUCT_STATUSES = ['draft', 'active', 'hidden', 'archived'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const PRODUCT_CATEGORIES = [
  'dress',
  'suit',
  'set',
  'accessory',
  'other',
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_GENDERS = [
  'girls',
  'boys',
  'women',
  'men',
  'unisex',
] as const;
export type ProductGender = (typeof PRODUCT_GENDERS)[number];

export const PRODUCT_OCCASIONS = [
  'wedding',
  'birthday',
  'christening',
  'photoshoot',
  'celebration',
  'other',
] as const;
export type ProductOccasion = (typeof PRODUCT_OCCASIONS)[number];

export interface RentalPrices {
  studio?: MoneyAmount;
  external?: MoneyAmount;
}

export interface RentalPriceOverrides {
  studio?: MoneyAmount;
  external?: MoneyAmount;
}

export interface ProductPhoto {
  url: string;
  publicId: string;
  alt?: string;
}

export interface ProductSeo {
  title?: string;
  description?: string;
  noIndex: boolean;
}

export interface ProductV2 {
  code?: string;
  name: string;
  slug: string;
  description?: string;
  category?: ProductCategory;
  gender?: ProductGender;
  color?: string;
  occasion: ProductOccasion[];
  ageTags: string[];
  brand?: string;
  familyLookGroup?: string;
  rentalEnabled: boolean;
  saleEnabled: boolean;
  rentalPrices?: RentalPrices;
  additionalDayPrice?: number;
  defaultSalePrice?: MoneyAmount;
  defaultDeposit: MoneyAmount;
  photos: ProductPhoto[];
  status: ProductStatus;
  seo: ProductSeo;
  createdAt?: Date;
  updatedAt?: Date;
}

export const VARIANT_STATUSES = ['active', 'inactive'] as const;
export type VariantStatus = (typeof VARIANT_STATUSES)[number];

export interface Variant {
  productId: Types.ObjectId;
  size: string;
  fitSizes?: string[];
  sku?: string;
  rentalPriceOverrides?: RentalPriceOverrides;
  salePriceOverride?: MoneyAmount;
  depositOverride?: MoneyAmount;
  status: VariantStatus;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export const INVENTORY_ITEM_STATUSES = [
  'active',
  'maintenance',
  'retired',
] as const;
export type InventoryItemStatus = (typeof INVENTORY_ITEM_STATUSES)[number];

export const INVENTORY_CONDITIONS = [
  'excellent',
  'good',
  'fair',
  'damaged',
] as const;
export type InventoryCondition = (typeof INVENTORY_CONDITIONS)[number];

export interface InventoryItem {
  variantId: Types.ObjectId;
  internalCode: string;
  status: InventoryItemStatus;
  condition: InventoryCondition;
  notes?: string;
  acquiredAt?: Date;
  retiredAt?: Date;
  bookingRevision: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export const RENTAL_MODES = ['studio', 'external'] as const;
export type RentalMode = (typeof RENTAL_MODES)[number];

export const RESERVATION_STATUSES = [
  'pending',
  'confirmed',
  'prepared',
  'rented',
  'returned',
  'cancelled',
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface DeliveryAddress { street: string; city: string; zip: string; country: 'CZ'; }
export type FulfillmentMethod = 'pickup' | 'balikovna' | 'balikovna_address';
export interface BalikovnaPoint { id: string; name: string; address: string; zip: string; }

export interface ReservationItem {
  productId: Types.ObjectId;
  variantId: Types.ObjectId;
  inventoryItemId: Types.ObjectId;
  productNameSnapshot: string;
  sizeSnapshot: string;
  rentalPriceSnapshot: MoneyAmount;
  depositSnapshot: MoneyAmount;
}

export interface CustomerSnapshot {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface Reservation {
  invoiceIssuedId?: string;
  invoiceAutomation?: {status: string; requestedAt: Date; requestedBy: string; errorCode?: string};
  partner?: import('../services/partner-referral.service').PartnerAttribution;
  partnerAudit?: Array<{action:string;at:Date;by:string;operationId?:string;amount?:number;method?:string;reference?:string}>;
  rewardPolicyVersion?: 1 | 2;
  fittingCreditId?: string;
  fittingDiscount?: {amount:number;number:string;appliedAt:Date;appliedBy:string};
  advanceRequired?: number;
  revolutAttempts?: import('../services/revolut.types').RevolutAttempt[];
  paymentOptions?: import('../services/payment-options').PaymentOptions;
  revolutActiveAttempt?: string;
  paymentRevision?: number;
  paymentEntries?: PaymentEntry[];
  paymentReport?: {
    operationId: string;
    kind: 'advance' | 'rental' | 'full' | 'cash';
    amount: number;
    rentalAmount: number;
    depositAmount: number;
    rentalReceivedBefore: number;
    depositReceivedBefore: number;
    reportedAt: Date;
  };
  reservationNumber: string;
  customerId?: Types.ObjectId;
  guestAccessTokenHash?: string;
  idempotencyKeyHash?: string;
  idempotencyRequestHash?: string;
  customerSnapshot: CustomerSnapshot;
  items: ReservationItem[];
  rentalMode: RentalMode;
  startDate: Date;
  endDate: Date;
  status: ReservationStatus;
  expiresAt?: Date | null;
  subtotal: MoneyAmount;
  deposit: MoneyAmount;
  totalDue: MoneyAmount;
  fulfillmentMethod?: FulfillmentMethod;
  balikovnaPoint?: BalikovnaPoint;
  deliveryAddress?: DeliveryAddress;
  shippingPrice?: number;
  rentalPolicyVersion?: '2026-11';
  occupiedStartDate?: Date;
  occupiedEndDate?: Date;
  paymentStatus: PaymentStatus;
  notes?: string;
  cancelledAt?: Date;
  cancellationReason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export const AVAILABILITY_BLOCK_REASONS = [
  'cleaning',
  'repair',
  'internal_use',
  'photoshoot',
  'other',
] as const;
export type AvailabilityBlockReason =
  (typeof AVAILABILITY_BLOCK_REASONS)[number];

export interface AvailabilityBlock {
  inventoryItemId: Types.ObjectId;
  startDate: Date;
  endDate: Date;
  reason: AvailabilityBlockReason;
  notes?: string;
  createdBy: Types.ObjectId;
  createdAt?: Date;
}
