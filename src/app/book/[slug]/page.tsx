import { notFound } from "next/navigation";
import { getAuthenticatedCustomerId } from "@/lib/auth";
import { getCustomerById, getPlatformSettings, getVehicleBySlug } from "@/lib/db";
import { BookingFunnelClient } from "@/components/BookingFunnelClient";
import type {
  MileagePlanId,
  PickupType,
  PricingPlanType,
  ProtectionTierId,
} from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function BookCarPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    pickupAt?: string;
    returnAt?: string;
    pickupType?: string;
    pricingPlan?: string;
    mileagePlan?: string;
    protectionTier?: string;
    childSeat?: string;
  }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const vehicle = getVehicleBySlug(slug);

  if (!vehicle) {
    notFound();
  }

  const customerId = await getAuthenticatedCustomerId();
  const loggedInCustomer = customerId ? getCustomerById(customerId) : null;
  const settings = getPlatformSettings();

  const defaultStart = new Date();
  defaultStart.setDate(defaultStart.getDate() + 1);
  defaultStart.setHours(10, 0, 0, 0);
  const defaultEnd = new Date(defaultStart);
  defaultEnd.setDate(defaultEnd.getDate() + 2);
  defaultEnd.setHours(10, 0, 0, 0);

  const pickupAt = query.pickupAt || defaultStart.toISOString();
  const returnAt = query.returnAt || defaultEnd.toISOString();
  const pickupType: PickupType = query.pickupType === "delivery" ? "delivery" : "hub";
  const pricingPlan: PricingPlanType =
    query.pricingPlan === "hourly" ||
    query.pricingPlan === "outstation" ||
    query.pricingPlan === "package_8hr"
      ? query.pricingPlan
      : "daily";
  const mileagePlan: MileagePlanId =
    query.mileagePlan === "extended_400" || query.mileagePlan === "unlimited"
      ? query.mileagePlan
      : "standard_250";
  const protectionTier: ProtectionTierId =
    query.protectionTier === "peace_of_mind" || query.protectionTier === "zero_deductible"
      ? query.protectionTier
      : "standard";
  const childSeat = query.childSeat === "1";

  return (
    <BookingFunnelClient
      vehicle={vehicle}
      loggedInCustomer={loggedInCustomer}
      codEnabled={settings.codEnabled}
      deliveryFeeOverride={settings.defaultDeliveryFee}
      pickupAt={pickupAt}
      returnAt={returnAt}
      initialPickupType={pickupType}
      initialPricingPlan={pricingPlan}
      initialMileagePlan={mileagePlan}
      initialProtectionTier={protectionTier}
      initialChildSeat={childSeat}
    />
  );
}
