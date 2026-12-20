import type { MileagePlanId, PickupType, PricingPlanType, ProtectionTierId } from "./pricing";

export type VehicleCategory = "SUV" | "MPV" | "Sedan" | "Hatchback" | "EV" | "Luxury";
export type VehicleStatus = "active" | "maintenance" | "retired";
export type ApprovalStatus = "approved" | "pending" | "rejected";

export type BookingStatus =
  | "pending_hold"
  | "pending_approval"
  | "confirmed"
  | "active"
  | "completed"
  | "cancelled";

export type BookingSource = "web" | "admin_manual";
export type KycStatus = "pending" | "verified" | "rejected";
export type PaymentMode = "online" | "cod_deposit";

export interface TripPhotoSet {
  front: string;
  rear: string;
  dashboardKm: string;
  fuelLevel: string;
  uploadedAt?: string;
}

export interface GpsBreadcrumb {
  lat: number;
  lng: number;
  timestamp: string;
  speedKmh: number;
  label: string;
}

export interface Vendor {
  id: string;
  businessName: string;
  ownerName: string;
  phone: string;
  email: string;
  city: string;
  idProofPath: string;
  addressProofPath: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankIfsc: string;
  commissionPercent: number;
  kycStatus: KycStatus;
  rating: number;
  canManagePricing: boolean;
  createdAt: string;
}

export interface Vehicle {
  id: string;
  vendorId: string;
  vendorName?: string;
  vendorRating?: number;
  city: string;
  brand: string;
  slug: string;
  makeModel: string;
  trim: string;
  year: number;
  color: string;
  licensePlate: string;
  category: VehicleCategory;
  transmission: "Automatic" | "Manual";
  fuelType: "Petrol" | "Diesel" | "Petrol + CNG" | "Hybrid" | "Electric";
  seats: number;
  luggageBags: number;
  hourlyRate: number;
  baseDailyRate: number;
  weekendDailyRate: number;
  outstationDailyRate: number;
  package8hrRate: number;
  kmLimitDaily: number;
  extraKmRate: number;
  securityDeposit: number;
  turnaroundBufferMins: number;
  approvalStatus: ApprovalStatus;
  status: VehicleStatus;
  rcBookPath: string;
  insurancePath: string;
  pucPath: string;
  imageUrl: string;
  interiorImageUrl: string;
  tagline: string;
  highlights: string[];
  gpsLat: number;
  gpsLng: number;
  odometerKm: number;
  rating: number;
  tripCount: number;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  licenseNumber: string;
  govtIdType: "Aadhaar" | "Passport" | "Voter ID";
  licenseImagePath: string;
  govtIdImagePath: string;
  kycStatus: KycStatus;
  isBlocked: boolean;
  createdAt: string;
}

export interface Booking {
  id: string;
  bookingCode: string;
  vehicleId: string;
  vendorId: string;
  customerId: string;
  city: string;
  pickupAt: string;
  returnAt: string;
  pickupType: PickupType;
  pickupHubLabel: string;
  deliveryAddress: string;
  pricingPlan: PricingPlanType;
  mileagePlan: MileagePlanId;
  protectionTier: ProtectionTierId;
  childSeat: boolean;
  rentalAmount: number;
  depositAmount: number;
  paymentMode: PaymentMode;
  codCollected: boolean;
  paymentMethod: "UPI" | "Card" | "NetBanking" | "COD Deposit" | "Cash/Offline";
  paymentStatus: "authorized" | "captured" | "refunded" | "due_pending";
  status: BookingStatus;
  source: BookingSource;
  notes: string;
  startPhotos: TripPhotoSet | null;
  startTripApproved: boolean;
  endPhotos: TripPhotoSet | null;
  startOdometerKm: number;
  endOdometerKm: number;
  extraKmCharge: number;
  lateFeeCharge: number;
  damageCharge: number;
  finesCharge: number;
  fuelDiffCharge: number;
  extendedHours: number;
  extensionCharge: number;
  dueAmount: number;
  duePaid: boolean;
  commissionPercent: number;
  adminCommissionAmount: number;
  vendorPayableAmount: number;
  settlementStatus: "pending" | "settled";
  gpsLat: number;
  gpsLng: number;
  gpsDistanceKm: number;
  gpsHistory: GpsBreadcrumb[];
  createdAt: string;
}

export interface BookingWithDetails extends Booking {
  vehicle: Vehicle;
  vendor: Vendor;
  customer: Customer;
  inspections: Inspection[];
}

export interface BlockedSlot {
  id: string;
  vehicleId: string;
  startAt: string;
  endAt: string;
  reason: "maintenance" | "cleaning" | "owner_use";
  notes: string;
  createdAt: string;
}

export interface Inspection {
  id: string;
  bookingId: string;
  stage: "pickup" | "return";
  odometerKm: number;
  fuelPercent: number;
  damageNotes: string;
  photoUrls: string[];
  createdAt: string;
}

export interface PlatformSettings {
  globalCommissionPercent: number;
  defaultExtraKmRate: number;
  defaultLateFeePerHour: number;
  defaultDeliveryFee: number;
  damagePenaltyMin: number;
  codEnabled: boolean;
  fuelDiffRatePerPercent: number;
}

export interface MasterData {
  cities: string[];
  brands: string[];
  models: string[];
  categories: VehicleCategory[];
  fuelTypes: Array<Vehicle["fuelType"]>;
}
