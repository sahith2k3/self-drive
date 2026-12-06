import type { MileagePlanId, PickupType, ProtectionTierId } from "./pricing";

export type VehicleCategory = "SUV" | "Sedan" | "Hatchback" | "EV" | "Luxury";
export type VehicleStatus = "active" | "maintenance" | "retired";

export type BookingStatus =
  | "pending_hold"
  | "pending_approval"
  | "confirmed"
  | "active"
  | "completed"
  | "cancelled";

export type BookingSource = "web" | "admin_manual";
export type KycStatus = "pending" | "verified" | "rejected";

export interface Vehicle {
  id: string;
  slug: string;
  makeModel: string;
  trim: string;
  year: number;
  color: string;
  licensePlate: string;
  category: VehicleCategory;
  transmission: "Automatic" | "Manual";
  fuelType: "Petrol" | "Diesel" | "Hybrid" | "Electric";
  seats: number;
  luggageBags: number;
  baseDailyRate: number;
  weekendDailyRate: number;
  securityDeposit: number;
  turnaroundBufferMins: number;
  status: VehicleStatus;
  imageUrl: string;
  tagline: string;
  highlights: string[];
  rating: number;
  tripCount: number;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  licenseNumber: string;
  govtIdType: "Aadhaar" | "Passport" | "Voter ID";
  licenseImagePath: string;
  govtIdImagePath: string;
  kycStatus: KycStatus;
  createdAt: string;
}

export interface Booking {
  id: string;
  bookingCode: string;
  vehicleId: string;
  customerId: string;
  pickupAt: string;
  returnAt: string;
  pickupType: PickupType;
  deliveryAddress: string;
  mileagePlan: MileagePlanId;
  protectionTier: ProtectionTierId;
  childSeat: boolean;
  rentalAmount: number;
  depositAmount: number;
  paymentMethod: "UPI" | "Card" | "NetBanking" | "Cash/Offline";
  paymentStatus: "authorized" | "captured" | "refunded";
  status: BookingStatus;
  source: BookingSource;
  notes: string;
  createdAt: string;
}

export interface BookingWithDetails extends Booking {
  vehicle: Vehicle;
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
