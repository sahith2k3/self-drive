import { getMasterData, listVehicles } from "@/lib/db";
import { ShowroomClient } from "@/components/ShowroomClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const vehicles = listVehicles();
  const masterData = getMasterData();
  return <ShowroomClient initialVehicles={vehicles} masterData={masterData} />;
}
