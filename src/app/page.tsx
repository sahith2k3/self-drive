import { listVehicles } from "@/lib/db";
import { ShowroomClient } from "@/components/ShowroomClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const vehicles = listVehicles();
  return <ShowroomClient initialVehicles={vehicles} />;
}
