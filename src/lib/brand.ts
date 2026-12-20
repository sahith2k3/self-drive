export const BRAND = {
  name: "OWNCARS",
  motto: "Keep Moving",
  tagline: "Keep Moving • Curated Self-Drive Cars. Zero Counter Lines. Exact Car Guaranteed.",
  city: "Bengaluru",
  hubAddress: "Indiranagar 100ft Road, HAL 2nd Stage, Bengaluru 560038",
  hubHours: "7:00 AM – 10:00 PM Daily",
  whatsappNumber: "918982251166",
  supportEmail: "concierge@owncars.in",
  supportPhoneDisplay: "+91 89822 51166",
  deliveryFeeInr: 499,
  deliveryRadiusKm: 18,
  defaultBufferMins: 120,
  minDriverAge: 21,
  minLicenseYears: 1,
} as const;

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function getWhatsAppLink(message: string): string {
  return `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(message)}`;
}
