import { notFound } from "next/navigation";
import { getBookingByCode } from "@/lib/db";
import { TripPassClient } from "@/components/TripPassClient";

export const dynamic = "force-dynamic";

export default async function TripPassPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  const booking = getBookingByCode(code);

  if (!booking) {
    notFound();
  }

  return <TripPassClient initialBooking={booking} justCreated={query.created === "1"} />;
}
