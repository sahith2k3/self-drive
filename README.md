# Own Cars — Self-Drive Car Rental & Vendor Listing Portal

A showcase and booking web application tailored for a curated **10-car self-drive fleet** in India (`INR ₹`), built with **Next.js 16 (App Router, TypeScript)**, **Tailwind CSS v4**, and **SQLite (`node:sqlite`)**.

## Key Features
- **10-Car Showroom (`/`)**: Exact vehicle showcase with category filters, live date/time availability checks, and transparent multi-day pricing.
- **Exact Car Pages (`/cars/[slug]`)**: Per-vehicle 14-day live calendar, km plans (`250 km/day`, `400 km/day`, `Unlimited`), protection tiers, doorstep delivery toggle, and itemized `₹` calculator.
- **Booking & KYC Funnel (`/book/[slug]`)**: Driving License & Govt ID upload, Razorpay/UPI demo checkout, and atomic overlap-protected reservation (`120`-min sanitization buffer).
- **Digital Trip Pass (`/trips` & `/trips/[code]`)**: Passwordless booking status tracker (`OC-2041`, `OC-2042`, `OC-2040`, `OC-2038`).
- **Owner Portal (`/admin`)**: Login-protected dashboard (`admin` / `owncars1234` default) featuring a 14-day **Master Gantt Timeline**, KYC approval queue, manual WhatsApp/walk-in booking logger, maintenance blocker, and pickup/return inspection logs.

## Local Development

```bash
npm install
npm run dev
```

## Deploying to Vercel

1. Import this repository in your Vercel dashboard (`Framework Preset: Next.js`, root `/`).
2. Recommended Environment Variables:
   - `ADMIN_USERNAME`: Owner portal username (defaults to `admin` if unset).
   - `ADMIN_PASSWORD`: Owner portal password (defaults to `owncars1234` if unset).
   - `ADMIN_SESSION_SECRET`: Long random string for signing admin session cookies.
3. **Database Note**: Out of the box, the app seeds `node:sqlite` into `/tmp/own-cars-data` when running on Vercel (`process.env.VERCEL`), which makes the demo work immediately with zero database setup. Because `/tmp` on serverless functions is ephemeral across cold starts, connect a managed PostgreSQL database (such as Neon or Supabase) and object storage (Vercel Blob / Cloudflare R2) before accepting real production bookings.
