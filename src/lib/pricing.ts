import { BRAND } from "./brand";

export type MileagePlanId = "standard_250" | "extended_400" | "unlimited";
export type ProtectionTierId = "standard" | "peace_of_mind" | "zero_deductible";
export type PickupType = "hub" | "delivery";
export type PricingPlanType = "hourly" | "daily" | "outstation" | "package_8hr";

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

export const PRICING_PLAN_OPTIONS: Array<{
  id: PricingPlanType;
  label: string;
  subtitle: string;
}> = [
  { id: "daily", label: "Daily", subtitle: "Flexible 24h blocks + multi-day off" },
  { id: "hourly", label: "Hourly", subtitle: "Short city errands (min 4 hrs)" },
  { id: "package_8hr", label: "8h / 80km Pack", subtitle: "Fixed 8-hour city bundle" },
  { id: "outstation", label: "Outstation", subtitle: "Interstate permit + 300 km/d" },
];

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
  hourlyRate?: number;
  baseDailyRate: number;
  weekendDailyRate: number;
  outstationDailyRate?: number;
  package8hrRate?: number;
  securityDeposit: number;
  pickupAt: string;
  returnAt: string;
  pricingPlan?: PricingPlanType;
  mileagePlan: MileagePlanId;
  protectionTier: ProtectionTierId;
  pickupType: PickupType;
  childSeat: boolean;
  deliveryFeeOverride?: number;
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
  const day = date.getDay();
  return day === 0 || day === 5 || day === 6;
}

export function calculateTripPrice(input: PriceInput): PriceBreakdown {
  const start = new Date(input.pickupAt);
  const end = new Date(input.returnAt);
  const diffMs = Math.max(0, end.getTime() - start.getTime());
  const rawHours = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
  const plan: PricingPlanType = input.pricingPlan ?? "daily";

  const billableDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  let weekdayDays = 0;
  let weekendDays = 0;
  let rawBaseRental = 0;
  let multiDayDiscountPercent = 0;

  if (plan === "hourly") {
    const billableHours = Math.max(4, rawHours);
    const hourly = input.hourlyRate ?? Math.round(input.baseDailyRate / 8);
    rawBaseRental = billableHours * hourly;
  } else if (plan === "package_8hr") {
    const packs = Math.max(1, Math.ceil(rawHours / 8));
    const packRate = input.package8hrRate ?? Math.round(input.baseDailyRate * 0.65);
    rawBaseRental = packs * packRate;
  } else if (plan === "outstation") {
    const outRate = input.outstationDailyRate ?? Math.round(input.baseDailyRate * 1.15);
    rawBaseRental = billableDays * outRate;
    if (billableDays >= 5) multiDayDiscountPercent = 10;
  } else {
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
    if (billableDays >= 7) multiDayDiscountPercent = 20;
    else if (billableDays >= 3) multiDayDiscountPercent = 10;
  }

  const multiDayDiscountAmount = Math.round((rawBaseRental * multiDayDiscountPercent) / 100);
  const baseRentalTotal = rawBaseRental - multiDayDiscountAmount;

  const mileage = MILEAGE_PLANS.find((m) => m.id === input.mileagePlan) ?? MILEAGE_PLANS[0];
  const protection =
    PROTECTION_TIERS.find((p) => p.id === input.protectionTier) ?? PROTECTION_TIERS[0];

  const mileageFee = plan === "hourly" || plan === "package_8hr" ? 0 : mileage.extraPerDayInr * billableDays;
  const protectionFee = protection.extraPerDayInr * billableDays;
  const deliveryFee =
    input.pickupType === "delivery" ? (input.deliveryFeeOverride ?? BRAND.deliveryFeeInr) : 0;
  const childSeatFee = input.childSeat ? CHILD_SEAT_PER_DAY_INR * billableDays : 0;

  const preTaxRental = baseRentalTotal + mileageFee + protectionFee + deliveryFee + childSeatFee;
  const gstAmount = Math.round(preTaxRental * 0.05);
  const rentalTotal = preTaxRental + gstAmount;
  const totalDueNow = rentalTotal + input.securityDeposit;

  return {
    totalHours: rawHours,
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

export function calculateEndTripCharges(input: {
  startOdometerKm: number;
  endOdometerKm: number;
  kmAllowanceTotal: number;
  extraKmRate: number;
  scheduledReturnAt: string;
  actualReturnAt: string;
  lateFeePerHour: number;
  mileagePlan: MileagePlanId;
  startFuelPercent?: number;
  endFuelPercent?: number;
  fuelDiffRatePerPercent?: number;
}): {
  distanceDrivenKm: number;
  extraKm: number;
  extraKmCharge: number;
  lateHours: number;
  lateFeeCharge: number;
  fuelDiffCharge: number;
} {
  const distanceDrivenKm = Math.max(0, input.endOdometerKm - input.startOdometerKm);
  const extraKm =
    input.mileagePlan === "unlimited"
      ? 0
      : Math.max(0, distanceDrivenKm - input.kmAllowanceTotal);
  const extraKmCharge = extraKm * input.extraKmRate;

  const sched = new Date(input.scheduledReturnAt).getTime();
  const actual = new Date(input.actualReturnAt).getTime();
  const lateMinutes = Math.max(0, Math.floor((actual - sched) / 60000));
  // 30-minute grace period
  const lateHours = lateMinutes > 30 ? Math.ceil((lateMinutes - 30) / 60) : 0;
  const lateFeeCharge = lateHours * input.lateFeePerHour;

  const startFuel = input.startFuelPercent ?? 100;
  const endFuel = input.endFuelPercent ?? startFuel;
  const missingFuelPct = Math.max(0, startFuel - endFuel);
  const fuelDiffCharge = missingFuelPct * (input.fuelDiffRatePerPercent ?? 60);

  return {
    distanceDrivenKm,
    extraKm,
    extraKmCharge,
    lateHours,
    lateFeeCharge,
    fuelDiffCharge,
  };
}
