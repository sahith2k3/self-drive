import { notFound } from "next/navigation";
import { getVehicleBusyWindows, getVehicleBySlug } from "@/lib/db";
import { CarDetailClient } from "@/components/CarDetailClient";
import type { PickupType, PricingPlanType } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function CarDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    pickupAt?: string;
    returnAt?: string;
    pickupType?: string;
    pricingPlan?: string;
  }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const vehicle = getVehicleBySlug(slug);

  if (!vehicle) {
    notFound();
  }

  const busyWindows = getVehicleBusyWindows(vehicle.id);
  const pickupType: PickupType = query.pickupType === "delivery" ? "delivery" : "hub";
  const pricingPlan: PricingPlanType =
    query.pricingPlan === "hourly" ||
    query.pricingPlan === "outstation" ||
    query.pricingPlan === "package_8hr"
      ? query.pricingPlan
      : "daily";

  return (
    <CarDetailClient
      vehicle={vehicle}
      busyWindows={busyWindows}
      initialPickupAt={query.pickupAt}
      initialReturnAt={query.returnAt}
      initialPickupType={pickupType}
      initialPricingPlan={pricingPlan}
    />
  );
}
