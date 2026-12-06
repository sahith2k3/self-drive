import { notFound } from "next/navigation";
import { getVehicleBusyWindows, getVehicleBySlug } from "@/lib/db";
import { CarDetailClient } from "@/components/CarDetailClient";
import type { PickupType } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function CarDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ pickupAt?: string; returnAt?: string; pickupType?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const vehicle = getVehicleBySlug(slug);

  if (!vehicle) {
    notFound();
  }

  const busyWindows = getVehicleBusyWindows(vehicle.id);
  const pickupType: PickupType = query.pickupType === "delivery" ? "delivery" : "hub";

  return (
    <CarDetailClient
      vehicle={vehicle}
      busyWindows={busyWindows}
      initialPickupAt={query.pickupAt}
      initialReturnAt={query.returnAt}
      initialPickupType={pickupType}
    />
  );
}
