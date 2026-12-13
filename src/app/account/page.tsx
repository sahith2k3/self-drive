import { getAuthenticatedCustomerId } from "@/lib/auth";
import { getCustomerById, getMasterData, listBookingsByCustomer } from "@/lib/db";
import { AccountClient } from "@/components/AccountClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const customerId = await getAuthenticatedCustomerId();
  const customer = customerId ? getCustomerById(customerId) : null;
  const bookings = customer ? listBookingsByCustomer(customer.id) : [];
  const master = getMasterData();

  return (
    <AccountClient
      initialCustomer={customer}
      initialBookings={bookings}
      cities={master.cities}
    />
  );
}
