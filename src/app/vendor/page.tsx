import { getAuthenticatedVendorId } from "@/lib/auth";
import { VendorPortalClient } from "@/components/VendorPortalClient";

export const dynamic = "force-dynamic";

export default async function VendorPage() {
  const vendorId = await getAuthenticatedVendorId();
  return <VendorPortalClient initialAuthed={Boolean(vendorId)} />;
}
