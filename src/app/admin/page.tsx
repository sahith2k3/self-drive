import { isAdminAuthenticated } from "@/lib/admin-auth";
import { AdminPortalClient } from "@/components/AdminPortalClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const authed = await isAdminAuthenticated();
  return <AdminPortalClient initialAuthed={authed} />;
}
