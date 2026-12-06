import { BRAND } from "./brand";

export type MileagePlanId = "standard_250" | "extended_400" | "unlimited";
export type ProtectionTierId = "standard" | "peace_of_mind" | "zero_deductible";
export type PickupType = "hub" | "delivery";

export interface MileagePlan {
  id: MileagePlanId;
  label: string;
  kmPerDayLabel: string;
  extraPerDayInr: number;
  overagePerKmInr: number;
  description: string;
}

export interface ProtectionTier {
  id: ProtectionTierId;
  label: string;
  extraPerDayInr: number;
  deductibleInr: number;
  summary: string;
  highlights: string[];
}

export const MILEAGE_PLANS: MileagePlan[] = [
  {
    id: "standard_250",
    label: "City & Weekend",
    kmPerDayLabel: "250 km / day included",
    extraPerDayInr: 0,
    overagePerKmInr: 12,
    description: "Ideal for city runs and nearby day trips.",
  },
  {
    id: "extended_400",
    label: "Highway Cruiser",
    kmPerDayLabel: "400 km / day included",
    extraPerDayInr: 450,
    overagePerKmInr: 10,
    description: "Built for Coorg, Mysuru, or Chickmagalur getaways.",
  },
  {
    id: "unlimited",
    label: "Unlimited Km",
    kmPerDayLabel: "Unlimited kilometres",
    extraPerDayInr: 950,
    overagePerKmInr: 0,
    description: "Drive as far as you want with zero distance anxiety.",
  },
];

export const PROTECTION_TIERS: ProtectionTier[] = [
  {
    id: "standard",
    label: "Standard Cover",
    extraPerDayInr: 0,
    deductibleInr: 10000,
    summary: "Included with every rental. Max liability capped at ₹10,000.",
    highlights: ["Third-party & comprehensive cover", "24/7 roadside assistance"],
  },
  {
    id: "peace_of_mind",
    label: "Peace of Mind",
    extraPerDayInr: 399,
    deductibleInr: 3000,
    summary: "Reduces damage liability cap to ₹3,000 + tyre & glass cover.",
    highlights: ["Low ₹3,000 deductible", "Windshield & tyre puncture cover"],
  },
  {
    id: "zero_deductible",
    label: "Zero-Deductible VIP",
    extraPerDayInr: 799,
    deductibleInr: 0,
    summary: "₹0 out-of-pocket for minor scuffs, dents, or glass damage.",
    highlights: ["₹0 deductible", "Priority replacement car if needed"],
  },
];

export const CHILD_SEAT_PER_DAY_INR = 250;

export interface PriceInput {
  baseDailyRate: number;
  weekendDailyRate: number;
  securityDeposit: number;
  pickupAt: string;
  returnAt: string;
  mileagePlan: MileagePlanId;
  protectionTier: ProtectionTierId;
  pickupType: PickupType;
  childSeat: boolean;
}

export interface PriceBreakdown {
  totalHours: number;
  billableDays: number;
  weekendDays: number;
  weekdayDays: number;
  baseRentalTotal: number;
  multiDayDiscountPercent: number;
  multiDayDiscountAmount: number;
  mileageFee: number;
  protectionFee: number;
  deliveryFee: number;
  childSeatFee: number;
  gstAmount: number;
  rentalTotal: number;
  securityDeposit: number;
  totalDueNow: number;
  effectiveDailyRate: number;
}

function isWeekendDay(date: Date): boolean {
  const day = date.getDay(); // 0=Sun, 5=Fri, 6=Sat
  return day === 0 || day === 5 || day === 6;
}

export function calculateTripPrice(input: PriceInput): PriceBreakdown {
  const start = new Date(input.pickupAt);
  const end = new Date(input.returnAt);
  const diffMs = Math.max(0, end.getTime() - start.getTime());
  const totalHours = Math.max(24, Math.ceil(diffMs / (1000 * 60 * 60)));

  // 30-minute grace already handled at UI/hour level; each 24h block = 1 day (minimum 1 day)
  const billableDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

  let weekdayDays = 0;
  let weekendDays = 0;
  let rawBaseRental = 0;

  for (let i = 0; i < billableDays; i++) {
    const dayDate = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    if (isWeekendDay(dayDate)) {
      weekendDays += 1;
      rawBaseRental += input.weekendDailyRate;
    } else {
      weekdayDays += 1;
      rawBaseRental += input.baseDailyRate;
    }
  }

  let multiDayDiscountPercent = 0;
  if (billableDays >= 7) {
    multiDayDiscountPercent = 20;
  } else if (billableDays >= 3) {
    multiDayDiscountPercent = 10;
  }

  const multiDayDiscountAmount = Math.round((rawBaseRental * multiDayDiscountPercent) / 100);
  const baseRentalTotal = rawBaseRental - multiDayDiscountAmount;

  const mileage = MILEAGE_PLANS.find((m) => m.id === input.mileagePlan) ?? MILEAGE_PLANS[0];
  const protection =
    PROTECTION_TIERS.find((p) => p.id === input.protectionTier) ?? PROTECTION_TIERS[0];

  const mileageFee = mileage.extraPerDayInr * billableDays;
  const protectionFee = protection.extraPerDayInr * billableDays;
  const deliveryFee = input.pickupType === "delivery" ? BRAND.deliveryFeeInr : 0;
  const childSeatFee = input.childSeat ? CHILD_SEAT_PER_DAY_INR * billableDays : 0;

  const preTaxRental = baseRentalTotal + mileageFee + protectionFee + deliveryFee + childSeatFee;
  const gstAmount = Math.round(preTaxRental * 0.05); // 5% GST clearly itemized
  const rentalTotal = preTaxRental + gstAmount;
  const totalDueNow = rentalTotal + input.securityDeposit;

  return {
    totalHours,
    billableDays,
    weekendDays,
    weekdayDays,
    baseRentalTotal,
    multiDayDiscountPercent,
    multiDayDiscountAmount,
    mileageFee,
    protectionFee,
    deliveryFee,
    childSeatFee,
    gstAmount,
    rentalTotal,
    securityDeposit: input.securityDeposit,
    totalDueNow,
    effectiveDailyRate: Math.round(rentalTotal / billableDays),
  };
}
