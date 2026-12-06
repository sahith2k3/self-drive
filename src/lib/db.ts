import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type {
  BlockedSlot,
  Booking,
  BookingStatus,
  BookingWithDetails,
  Customer,
  Inspection,
  KycStatus,
  Vehicle,
  VehicleStatus,
} from "./types";
import type { MileagePlanId, PickupType, ProtectionTierId } from "./pricing";
import { getDataDir } from "./storage-paths";

const DATA_DIR = getDataDir();
const DB_PATH = path.join(DATA_DIR, "kora-drive.db");

declare global {
  var __koraDriveDb: DatabaseSync | undefined;
  var __koraDriveSeeded: boolean | undefined;
}

function getDb(): DatabaseSync {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!globalThis.__koraDriveDb) {
    const db = new DatabaseSync(DB_PATH);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    initSchema(db);
    globalThis.__koraDriveDb = db;
  }

  if (!globalThis.__koraDriveSeeded) {
    seedIfEmpty(globalThis.__koraDriveDb);
    globalThis.__koraDriveSeeded = true;
  }

  return globalThis.__koraDriveDb;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      make_model TEXT NOT NULL,
      trim TEXT NOT NULL,
      year INTEGER NOT NULL,
      color TEXT NOT NULL,
      license_plate TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      transmission TEXT NOT NULL,
      fuel_type TEXT NOT NULL,
      seats INTEGER NOT NULL,
      luggage_bags INTEGER NOT NULL,
      base_daily_rate REAL NOT NULL,
      weekend_daily_rate REAL NOT NULL,
      security_deposit REAL NOT NULL,
      turnaround_buffer_mins INTEGER NOT NULL DEFAULT 120,
      status TEXT NOT NULL DEFAULT 'active',
      image_url TEXT NOT NULL,
      tagline TEXT NOT NULL,
      highlights_json TEXT NOT NULL,
      rating REAL NOT NULL DEFAULT 4.9,
      trip_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      email TEXT NOT NULL,
      license_number TEXT NOT NULL,
      govt_id_type TEXT NOT NULL DEFAULT 'Aadhaar',
      license_image_path TEXT NOT NULL DEFAULT '',
      govt_id_image_path TEXT NOT NULL DEFAULT '',
      kyc_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      booking_code TEXT UNIQUE NOT NULL,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
      customer_id TEXT NOT NULL REFERENCES customers(id),
      pickup_at TEXT NOT NULL,
      return_at TEXT NOT NULL,
      pickup_type TEXT NOT NULL DEFAULT 'hub',
      delivery_address TEXT NOT NULL DEFAULT '',
      mileage_plan TEXT NOT NULL DEFAULT 'standard_250',
      protection_tier TEXT NOT NULL DEFAULT 'standard',
      child_seat INTEGER NOT NULL DEFAULT 0,
      rental_amount REAL NOT NULL,
      deposit_amount REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'UPI',
      payment_status TEXT NOT NULL DEFAULT 'authorized',
      status TEXT NOT NULL DEFAULT 'pending_approval',
      source TEXT NOT NULL DEFAULT 'web',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blocked_slots (
      id TEXT PRIMARY KEY,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      reason TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inspections (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL REFERENCES bookings(id),
      stage TEXT NOT NULL,
      odometer_km INTEGER NOT NULL,
      fuel_percent INTEGER NOT NULL,
      damage_notes TEXT NOT NULL DEFAULT '',
      photo_urls_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_window
      ON bookings(vehicle_id, pickup_at, return_at, status);
    CREATE INDEX IF NOT EXISTS idx_blocked_vehicle_window
      ON blocked_slots(vehicle_id, start_at, end_at);
  `);
}

function addDaysIso(baseDate: Date, days: number, hour = 10): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function seedIfEmpty(db: DatabaseSync) {
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM vehicles").get() as { cnt: number };
  if (countRow && countRow.cnt > 0) return;

  const vehicles: Array<Omit<Vehicle, "highlights"> & { highlights: string[] }> = [
    {
      id: "veh-1",
      slug: "mahindra-thar-roxx-ax7l",
      makeModel: "Mahindra Thar Roxx",
      trim: "AX7L 4x4 Diesel AT",
      year: 2025,
      color: "Deep Forest Green",
      licensePlate: "KA-03-KD-4011",
      category: "SUV",
      transmission: "Automatic",
      fuelType: "Diesel",
      seats: 5,
      luggageBags: 3,
      baseDailyRate: 4200,
      weekendDailyRate: 4800,
      securityDeposit: 10000,
      turnaroundBufferMins: 120,
      status: "active",
      imageUrl: "/cars/thar-roxx.png",
      tagline: "Panoramic sunroof, 4x4 capability & Harman Kardon audio for weekend trails.",
      highlights: ["Panoramic Sunroof", "4x4 Low Range", "360° Camera", "Level-2 ADAS"],
      rating: 4.95,
      tripCount: 28,
    },
    {
      id: "veh-2",
      slug: "toyota-innova-hycross-zx",
      makeModel: "Toyota Innova Hycross",
      trim: "ZX(O) Strong Hybrid",
      year: 2025,
      color: "Attitude Black",
      licensePlate: "KA-03-KD-4012",
      category: "SUV",
      transmission: "Automatic",
      fuelType: "Hybrid",
      seats: 7,
      luggageBags: 5,
      baseDailyRate: 4800,
      weekendDailyRate: 5400,
      securityDeposit: 10000,
      turnaroundBufferMins: 120,
      status: "active",
      imageUrl: "/cars/innova-hycross.png",
      tagline: "Ottoman captain seats & 21 km/l hybrid efficiency for effortless family road trips.",
      highlights: ["Ottoman 2nd Row", "7 Seater", "JBL 9-Speaker", "21 km/l Hybrid"],
      rating: 4.98,
      tripCount: 41,
    },
    {
      id: "veh-3",
      slug: "tata-nexon-ev-empowered",
      makeModel: "Tata Nexon.ev",
      trim: "Empowered+ Long Range",
      year: 2025,
      color: "Empower Oxide",
      licensePlate: "KA-03-KD-4013",
      category: "EV",
      transmission: "Automatic",
      fuelType: "Electric",
      seats: 5,
      luggageBags: 3,
      baseDailyRate: 3100,
      weekendDailyRate: 3500,
      securityDeposit: 7500,
      turnaroundBufferMins: 180,
      status: "active",
      imageUrl: "/cars/nexon-ev.svg",
      tagline: "Whisper-quiet 380 km real-world range with fast CCS2 charging & ventilated seats.",
      highlights: ["380 km Range", "Ventilated Seats", "12.3\" Touchscreen", "Zero Fuel Cost"],
      rating: 4.91,
      tripCount: 34,
    },
    {
      id: "veh-4",
      slug: "hyundai-creta-sxo-turbo",
      makeModel: "Hyundai Creta",
      trim: "SX(O) 1.5 Turbo DCT",
      year: 2025,
      color: "Abyss Black",
      licensePlate: "KA-03-KD-4014",
      category: "SUV",
      transmission: "Automatic",
      fuelType: "Petrol",
      seats: 5,
      luggageBags: 4,
      baseDailyRate: 3200,
      weekendDailyRate: 3700,
      securityDeposit: 7500,
      turnaroundBufferMins: 120,
      status: "active",
      imageUrl: "/cars/hyundai-creta.png",
      tagline: "India's favourite all-rounder with Bose sound, dual-zone climate & ADAS.",
      highlights: ["Bose 8-Speaker", "Panoramic Sunroof", "Ventilated Front", "FASTag Active"],
      rating: 4.92,
      tripCount: 52,
    },
    {
      id: "veh-5",
      slug: "maruti-jimny-alpha-4x4",
      makeModel: "Maruti Suzuki Jimny",
      trim: "Alpha AllGrip Pro AT",
      year: 2024,
      color: "Kinetic Yellow",
      licensePlate: "KA-03-KD-4015",
      category: "SUV",
      transmission: "Automatic",
      fuelType: "Petrol",
      seats: 4,
      luggageBags: 2,
      baseDailyRate: 2900,
      weekendDailyRate: 3400,
      securityDeposit: 7500,
      turnaroundBufferMins: 120,
      status: "active",
      imageUrl: "/cars/suzuki-jimny.png",
      tagline: "Compact ladder-frame 4x4 built for narrow coffee-estate tracks and hill stations.",
      highlights: ["AllGrip Pro 4x4", "Wireless CarPlay", "Cruise Control", "Headlamp Washers"],
      rating: 4.89,
      tripCount: 19,
    },
    {
      id: "veh-6",
      slug: "honda-city-ehev-zx",
      makeModel: "Honda City e:HEV",
      trim: "ZX Strong Hybrid",
      year: 2025,
      color: "Platinum White Pearl",
      licensePlate: "KA-03-KD-4016",
      category: "Sedan",
      transmission: "Automatic",
      fuelType: "Hybrid",
      seats: 5,
      luggageBags: 4,
      baseDailyRate: 3000,
      weekendDailyRate: 3400,
      securityDeposit: 7500,
      turnaroundBufferMins: 120,
      status: "active",
      imageUrl: "/cars/honda-city.png",
      tagline: "27 km/l executive sedan with Honda Sensing ADAS and plush rear legroom.",
      highlights: ["27 km/l Hybrid", "Honda Sensing", "LaneWatch Camera", "506L Boot"],
      rating: 4.94,
      tripCount: 31,
    },
    {
      id: "veh-7",
      slug: "volkswagen-virtus-gt-plus",
      makeModel: "Volkswagen Virtus",
      trim: "GT Plus 1.5 TSI DSG",
      year: 2025,
      color: "Wild Cherry Red",
      licensePlate: "KA-03-KD-4017",
      category: "Sedan",
      transmission: "Automatic",
      fuelType: "Petrol",
      seats: 5,
      luggageBags: 4,
      baseDailyRate: 3400,
      weekendDailyRate: 3900,
      securityDeposit: 8000,
      turnaroundBufferMins: 120,
      status: "active",
      imageUrl: "/cars/vw-virtus.png",
      tagline: "150 PS German turbo-DSG driving dynamics with 5-star Global NCAP safety.",
      highlights: ["1.5 TSI 150 PS", "7-Speed DSG", "5-Star Safety", "Paddle Shifters"],
      rating: 4.96,
      tripCount: 37,
    },
    {
      id: "veh-8",
      slug: "kia-seltos-gtx-dct",
      makeModel: "Kia Seltos",
      trim: "GTX+ 1.5 Turbo DCT",
      year: 2025,
      color: "Matte Graphite",
      licensePlate: "KA-03-KD-4018",
      category: "SUV",
      transmission: "Automatic",
      fuelType: "Petrol",
      seats: 5,
      luggageBags: 4,
      baseDailyRate: 3300,
      weekendDailyRate: 3800,
      securityDeposit: 7500,
      turnaroundBufferMins: 120,
      status: "active",
      imageUrl: "/cars/kia-seltos.png",
      tagline: "Matte graphite showstopper with dual 10.25\" screens and 360° surround view.",
      highlights: ["Matte Graphite", "Dual 10.25\" Displays", "Bose Audio", "360° Blind View"],
      rating: 4.9,
      tripCount: 29,
    },
    {
      id: "veh-9",
      slug: "maruti-swift-zxi-amt",
      makeModel: "Maruti Suzuki Swift",
      trim: "ZXi+ AMT",
      year: 2025,
      color: "Luster Blue",
      licensePlate: "KA-03-KD-4019",
      category: "Hatchback",
      transmission: "Automatic",
      fuelType: "Petrol",
      seats: 5,
      luggageBags: 2,
      baseDailyRate: 1700,
      weekendDailyRate: 2000,
      securityDeposit: 5000,
      turnaroundBufferMins: 90,
      status: "active",
      imageUrl: "/cars/suzuki-swift.png",
      tagline: "Nimble city hatchback with 25 km/l economy and effortless urban parking.",
      highlights: ["25 km/l Mileage", "Wireless CarPlay", "6 Airbags", "Easy City Parking"],
      rating: 4.87,
      tripCount: 64,
    },
    {
      id: "veh-10",
      slug: "bmw-x1-msport",
      makeModel: "BMW X1",
      trim: "sDrive18i M Sport",
      year: 2025,
      color: "Mineral White Metallic",
      licensePlate: "KA-03-KD-4020",
      category: "Luxury",
      transmission: "Automatic",
      fuelType: "Petrol",
      seats: 5,
      luggageBags: 4,
      baseDailyRate: 7500,
      weekendDailyRate: 8500,
      securityDeposit: 15000,
      turnaroundBufferMins: 180,
      status: "active",
      imageUrl: "/cars/bmw-x1.png",
      tagline: "Flagship M Sport luxury SUV with Harman Kardon audio & curved iDrive display.",
      highlights: ["M Sport Package", "Curved Widescreen", "Harman Kardon", "Memory Seats"],
      rating: 5.0,
      tripCount: 14,
    },
  ];

  const insertVeh = db.prepare(`
    INSERT INTO vehicles (
      id, slug, make_model, trim, year, color, license_plate, category,
      transmission, fuel_type, seats, luggage_bags, base_daily_rate,
      weekend_daily_rate, security_deposit, turnaround_buffer_mins, status,
      image_url, tagline, highlights_json, rating, trip_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const v of vehicles) {
    insertVeh.run(
      v.id,
      v.slug,
      v.makeModel,
      v.trim,
      v.year,
      v.color,
      v.licensePlate,
      v.category,
      v.transmission,
      v.fuelType,
      v.seats,
      v.luggageBags,
      v.baseDailyRate,
      v.weekendDailyRate,
      v.securityDeposit,
      v.turnaroundBufferMins,
      v.status,
      v.imageUrl,
      v.tagline,
      JSON.stringify(v.highlights),
      v.rating,
      v.tripCount
    );
  }

  const now = new Date();
  const insertCust = db.prepare(`
    INSERT INTO customers (
      id, full_name, phone, email, license_number, govt_id_type,
      license_image_path, govt_id_image_path, kyc_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertCust.run(
    "cust-1",
    "Arjun Deshmukh",
    "+91 98801 44210",
    "arjun.d@example.in",
    "KA03 20190045128",
    "Aadhaar",
    "/demo-kyc-dl.svg",
    "/demo-kyc-id.svg",
    "verified",
    now.toISOString()
  );
  insertCust.run(
    "cust-2",
    "Meera Nair",
    "+91 99002 78123",
    "meera.nair@example.in",
    "KA01 20210089412",
    "Passport",
    "/demo-kyc-dl.svg",
    "/demo-kyc-id.svg",
    "pending",
    now.toISOString()
  );
  insertCust.run(
    "cust-3",
    "Rohan Kulkarni",
    "+91 97411 30019",
    "rohan.k@example.in",
    "MH12 20180012904",
    "Aadhaar",
    "/demo-kyc-dl.svg",
    "/demo-kyc-id.svg",
    "verified",
    now.toISOString()
  );

  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      id, booking_code, vehicle_id, customer_id, pickup_at, return_at,
      pickup_type, delivery_address, mileage_plan, protection_tier, child_seat,
      rental_amount, deposit_amount, payment_method, payment_status, status,
      source, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Sample 1: Confirmed booking (Thar Roxx, +1 to +3 days)
  insertBooking.run(
    "bkg-1",
    "KD-2041",
    "veh-1",
    "cust-1",
    addDaysIso(now, 1, 9),
    addDaysIso(now, 3, 18),
    "hub",
    "",
    "extended_400",
    "peace_of_mind",
    0,
    14490,
    10000,
    "UPI",
    "captured",
    "confirmed",
    "web",
    "Weekend Coorg trip — requested roof rails check.",
    now.toISOString()
  );

  // Sample 2: Pending Owner Approval (Virtus GT, +2 to +4 days)
  insertBooking.run(
    "bkg-2",
    "KD-2042",
    "veh-7",
    "cust-2",
    addDaysIso(now, 2, 10),
    addDaysIso(now, 4, 10),
    "delivery",
    "12th Main Rd, Koramangala 4th Block, Bengaluru",
    "standard_250",
    "zero_deductible",
    0,
    9972,
    8000,
    "UPI",
    "authorized",
    "pending_approval",
    "web",
    "First-time customer — KYC awaiting owner verification.",
    now.toISOString()
  );

  // Sample 3: Active Trip right now (Creta, -1 to +1 days)
  insertBooking.run(
    "bkg-3",
    "KD-2040",
    "veh-4",
    "cust-3",
    addDaysIso(now, -1, 10),
    addDaysIso(now, 1, 16),
    "hub",
    "",
    "unlimited",
    "standard",
    1,
    11235,
    7500,
    "Card",
    "captured",
    "active",
    "admin_manual",
    "Repeat corporate client — booked via WhatsApp.",
    now.toISOString()
  );

  // Sample 4: Blocked slot for Nexon EV servicing (+3 to +4 days)
  db.prepare(`
    INSERT INTO blocked_slots (id, vehicle_id, start_at, end_at, reason, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "blk-1",
    "veh-3",
    addDaysIso(now, 3, 8),
    addDaysIso(now, 4, 18),
    "maintenance",
    "15,000 km scheduled Tata EV service & battery health check",
    now.toISOString()
  );

  // Sample pickup inspection for active booking KD-2040
  db.prepare(`
    INSERT INTO inspections (id, booking_id, stage, odometer_km, fuel_percent, damage_notes, photo_urls_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "insp-1",
    "bkg-3",
    "pickup",
    14280,
    100,
    "Clean exterior, zero scratches on alloys or bumper. Spare wheel & jack verified.",
    "[]",
    now.toISOString()
  );
}

function mapVehicle(row: Record<string, unknown>): Vehicle {
  return {
    id: String(row.id),
    slug: String(row.slug),
    makeModel: String(row.make_model),
    trim: String(row.trim),
    year: Number(row.year),
    color: String(row.color),
    licensePlate: String(row.license_plate),
    category: row.category as Vehicle["category"],
    transmission: row.transmission as Vehicle["transmission"],
    fuelType: row.fuel_type as Vehicle["fuelType"],
    seats: Number(row.seats),
    luggageBags: Number(row.luggage_bags),
    baseDailyRate: Number(row.base_daily_rate),
    weekendDailyRate: Number(row.weekend_daily_rate),
    securityDeposit: Number(row.security_deposit),
    turnaroundBufferMins: Number(row.turnaround_buffer_mins),
    status: row.status as VehicleStatus,
    imageUrl: String(row.image_url),
    tagline: String(row.tagline),
    highlights: JSON.parse(String(row.highlights_json || "[]")) as string[],
    rating: Number(row.rating),
    tripCount: Number(row.trip_count),
  };
}

function mapCustomer(row: Record<string, unknown>): Customer {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    phone: String(row.phone),
    email: String(row.email),
    licenseNumber: String(row.license_number),
    govtIdType: (row.govt_id_type as Customer["govtIdType"]) ?? "Aadhaar",
    licenseImagePath: String(row.license_image_path ?? ""),
    govtIdImagePath: String(row.govt_id_image_path ?? ""),
    kycStatus: row.kyc_status as KycStatus,
    createdAt: String(row.created_at),
  };
}

function mapBooking(row: Record<string, unknown>): Booking {
  return {
    id: String(row.id),
    bookingCode: String(row.booking_code),
    vehicleId: String(row.vehicle_id),
    customerId: String(row.customer_id),
    pickupAt: String(row.pickup_at),
    returnAt: String(row.return_at),
    pickupType: row.pickup_type as PickupType,
    deliveryAddress: String(row.delivery_address ?? ""),
    mileagePlan: row.mileage_plan as MileagePlanId,
    protectionTier: row.protection_tier as ProtectionTierId,
    childSeat: Boolean(row.child_seat),
    rentalAmount: Number(row.rental_amount),
    depositAmount: Number(row.deposit_amount),
    paymentMethod: row.payment_method as Booking["paymentMethod"],
    paymentStatus: row.payment_status as Booking["paymentStatus"],
    status: row.status as BookingStatus,
    source: row.source as Booking["source"],
    notes: String(row.notes ?? ""),
    createdAt: String(row.created_at),
  };
}

function mapBlockedSlot(row: Record<string, unknown>): BlockedSlot {
  return {
    id: String(row.id),
    vehicleId: String(row.vehicle_id),
    startAt: String(row.start_at),
    endAt: String(row.end_at),
    reason: row.reason as BlockedSlot["reason"],
    notes: String(row.notes ?? ""),
    createdAt: String(row.created_at),
  };
}

function mapInspection(row: Record<string, unknown>): Inspection {
  return {
    id: String(row.id),
    bookingId: String(row.booking_id),
    stage: row.stage as Inspection["stage"],
    odometerKm: Number(row.odometer_km),
    fuelPercent: Number(row.fuel_percent),
    damageNotes: String(row.damage_notes ?? ""),
    photoUrls: JSON.parse(String(row.photo_urls_json || "[]")) as string[],
    createdAt: String(row.created_at),
  };
}

export function listVehicles(): Vehicle[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM vehicles ORDER BY id ASC").all();
  return rows.map(mapVehicle);
}

export function getVehicleBySlug(slug: string): Vehicle | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM vehicles WHERE slug = ?").get(slug);
  return row ? mapVehicle(row) : null;
}

export function getVehicleById(id: string): Vehicle | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(id);
  return row ? mapVehicle(row) : null;
}

export function updateVehicleAdmin(
  vehicleId: string,
  updates: {
    status?: VehicleStatus;
    baseDailyRate?: number;
    weekendDailyRate?: number;
    securityDeposit?: number;
    turnaroundBufferMins?: number;
  }
): Vehicle | null {
  const db = getDb();
  const current = getVehicleById(vehicleId);
  if (!current) return null;

  db.prepare(`
    UPDATE vehicles
    SET status = ?, base_daily_rate = ?, weekend_daily_rate = ?,
        security_deposit = ?, turnaround_buffer_mins = ?
    WHERE id = ?
  `).run(
    updates.status ?? current.status,
    updates.baseDailyRate ?? current.baseDailyRate,
    updates.weekendDailyRate ?? current.weekendDailyRate,
    updates.securityDeposit ?? current.securityDeposit,
    updates.turnaroundBufferMins ?? current.turnaroundBufferMins,
    vehicleId
  );

  return getVehicleById(vehicleId);
}

export function checkVehicleAvailability(
  vehicleId: string,
  pickupAt: string,
  returnAt: string,
  excludeBookingId?: string
): { available: boolean; conflictReason?: string } {
  const db = getDb();
  const vehicle = getVehicleById(vehicleId);
  if (!vehicle) {
    return { available: false, conflictReason: "Vehicle not found." };
  }
  if (vehicle.status !== "active") {
    return { available: false, conflictReason: "Vehicle is currently in maintenance." };
  }

  const reqStart = new Date(pickupAt).getTime();
  const reqEnd = new Date(returnAt).getTime();
  if (!Number.isFinite(reqStart) || !Number.isFinite(reqEnd) || reqEnd <= reqStart) {
    return { available: false, conflictReason: "Return time must be after pickup time." };
  }

  const bufferMs = vehicle.turnaroundBufferMins * 60 * 1000;

  const activeBookings = db
    .prepare(
      `SELECT id, booking_code, pickup_at, return_at
       FROM bookings
       WHERE vehicle_id = ?
         AND status IN ('pending_hold', 'pending_approval', 'confirmed', 'active')`
    )
    .all(vehicleId);

  for (const b of activeBookings) {
    if (excludeBookingId && String(b.id) === excludeBookingId) continue;
    const bStart = new Date(String(b.pickup_at)).getTime() - bufferMs;
    const bEnd = new Date(String(b.return_at)).getTime() + bufferMs;
    if (reqStart < bEnd && reqEnd > bStart) {
      return {
        available: false,
        conflictReason: `Conflicts with existing booking ${String(b.booking_code)} (includes ${vehicle.turnaroundBufferMins}-min sanitization buffer).`,
      };
    }
  }

  const blocks = db
    .prepare("SELECT id, start_at, end_at, reason FROM blocked_slots WHERE vehicle_id = ?")
    .all(vehicleId);

  for (const blk of blocks) {
    const sStart = new Date(String(blk.start_at)).getTime();
    const sEnd = new Date(String(blk.end_at)).getTime();
    if (reqStart < sEnd && reqEnd > sStart) {
      return {
        available: false,
        conflictReason: `Vehicle blocked for ${String(blk.reason)} during these dates.`,
      };
    }
  }

  return { available: true };
}

export function getVehicleBusyWindows(vehicleId: string): Array<{
  startAt: string;
  endAt: string;
  type: "booking" | "blocked";
  label: string;
}> {
  const db = getDb();
  const bookings = db
    .prepare(
      `SELECT booking_code, pickup_at, return_at, status
       FROM bookings
       WHERE vehicle_id = ?
         AND status IN ('pending_hold', 'pending_approval', 'confirmed', 'active')
       ORDER BY pickup_at ASC`
    )
    .all(vehicleId);

  const blocks = db
    .prepare("SELECT start_at, end_at, reason FROM blocked_slots WHERE vehicle_id = ? ORDER BY start_at ASC")
    .all(vehicleId);

  return [
    ...bookings.map((b) => ({
      startAt: String(b.pickup_at),
      endAt: String(b.return_at),
      type: "booking" as const,
      label: b.status === "pending_approval" ? "Pending Approval" : "Booked",
    })),
    ...blocks.map((blk) => ({
      startAt: String(blk.start_at),
      endAt: String(blk.end_at),
      type: "blocked" as const,
      label: `Blocked (${String(blk.reason)})`,
    })),
  ];
}

export interface CreateBookingPayload {
  vehicleId: string;
  pickupAt: string;
  returnAt: string;
  pickupType: PickupType;
  deliveryAddress: string;
  mileagePlan: MileagePlanId;
  protectionTier: ProtectionTierId;
  childSeat: boolean;
  rentalAmount: number;
  depositAmount: number;
  paymentMethod: Booking["paymentMethod"];
  source: Booking["source"];
  notes?: string;
  customer: {
    fullName: string;
    phone: string;
    email: string;
    licenseNumber: string;
    govtIdType: Customer["govtIdType"];
    licenseImagePath: string;
    govtIdImagePath: string;
  };
  initialStatus?: BookingStatus;
}

export function createBookingAtomic(
  payload: CreateBookingPayload
): { ok: true; booking: BookingWithDetails } | { ok: false; error: string } {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");

  try {
    const availability = checkVehicleAvailability(
      payload.vehicleId,
      payload.pickupAt,
      payload.returnAt
    );
    if (!availability.available) {
      db.exec("ROLLBACK");
      return { ok: false, error: availability.conflictReason || "Dates unavailable." };
    }

    const nowIso = new Date().toISOString();
    const normalizedPhone = payload.customer.phone.trim();
    const existingCust = db
      .prepare("SELECT * FROM customers WHERE phone = ?")
      .get(normalizedPhone);

    let customerId: string;
    if (existingCust) {
      customerId = String(existingCust.id);
      db.prepare(`
        UPDATE customers
        SET full_name = ?, email = ?, license_number = ?, govt_id_type = ?,
            license_image_path = CASE WHEN ? != '' THEN ? ELSE license_image_path END,
            govt_id_image_path = CASE WHEN ? != '' THEN ? ELSE govt_id_image_path END
        WHERE id = ?
      `).run(
        payload.customer.fullName.trim(),
        payload.customer.email.trim(),
        payload.customer.licenseNumber.trim().toUpperCase(),
        payload.customer.govtIdType,
        payload.customer.licenseImagePath,
        payload.customer.licenseImagePath,
        payload.customer.govtIdImagePath,
        payload.customer.govtIdImagePath,
        customerId
      );
    } else {
      customerId = `cust-${crypto.randomUUID().slice(0, 8)}`;
      db.prepare(`
        INSERT INTO customers (
          id, full_name, phone, email, license_number, govt_id_type,
          license_image_path, govt_id_image_path, kyc_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        customerId,
        payload.customer.fullName.trim(),
        normalizedPhone,
        payload.customer.email.trim(),
        payload.customer.licenseNumber.trim().toUpperCase(),
        payload.customer.govtIdType,
        payload.customer.licenseImagePath,
        payload.customer.govtIdImagePath,
        payload.source === "admin_manual" ? "verified" : "pending",
        nowIso
      );
    }

    const bookingId = `bkg-${crypto.randomUUID().slice(0, 8)}`;
    const randomDigits = Math.floor(2100 + Math.random() * 7899);
    const bookingCode = `KD-${randomDigits}`;
    const status: BookingStatus = payload.initialStatus ?? "pending_approval";
    const paymentStatus = status === "confirmed" ? "captured" : "authorized";

    db.prepare(`
      INSERT INTO bookings (
        id, booking_code, vehicle_id, customer_id, pickup_at, return_at,
        pickup_type, delivery_address, mileage_plan, protection_tier, child_seat,
        rental_amount, deposit_amount, payment_method, payment_status, status,
        source, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      bookingId,
      bookingCode,
      payload.vehicleId,
      customerId,
      payload.pickupAt,
      payload.returnAt,
      payload.pickupType,
      payload.deliveryAddress.trim(),
      payload.mileagePlan,
      payload.protectionTier,
      payload.childSeat ? 1 : 0,
      payload.rentalAmount,
      payload.depositAmount,
      payload.paymentMethod,
      paymentStatus,
      status,
      payload.source,
      (payload.notes ?? "").trim(),
      nowIso
    );

    db.exec("COMMIT");
    const full = getBookingByCode(bookingCode);
    if (!full) {
      return { ok: false, error: "Booking created but could not be reloaded." };
    }
    return { ok: true, booking: full };
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to create booking.",
    };
  }
}

export function getBookingByCode(bookingCode: string): BookingWithDetails | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM bookings WHERE UPPER(booking_code) = UPPER(?)")
    .get(bookingCode.trim());
  if (!row) return null;

  const booking = mapBooking(row);
  const vehicle = getVehicleById(booking.vehicleId);
  const custRow = db.prepare("SELECT * FROM customers WHERE id = ?").get(booking.customerId);
  if (!vehicle || !custRow) return null;

  const inspRows = db
    .prepare("SELECT * FROM inspections WHERE booking_id = ? ORDER BY created_at ASC")
    .all(booking.id);

  return {
    ...booking,
    vehicle,
    customer: mapCustomer(custRow),
    inspections: inspRows.map(mapInspection),
  };
}

export function findBookingsByLookup(query: string): BookingWithDetails[] {
  const db = getDb();
  const cleaned = query.trim();
  if (!cleaned) return [];

  const rows = db
    .prepare(`
      SELECT b.*
      FROM bookings b
      JOIN customers c ON c.id = b.customer_id
      WHERE UPPER(b.booking_code) = UPPER(?)
         OR REPLACE(c.phone, ' ', '') LIKE '%' || REPLACE(?, ' ', '') || '%'
         OR LOWER(c.email) = LOWER(?)
      ORDER BY b.created_at DESC
      LIMIT 10
    `)
    .all(cleaned, cleaned, cleaned);

  return rows
    .map((r) => getBookingByCode(String(r.booking_code)))
    .filter((b): b is BookingWithDetails => b !== null);
}

export function listAllBookings(): BookingWithDetails[] {
  const db = getDb();
  const rows = db.prepare("SELECT booking_code FROM bookings ORDER BY pickup_at DESC").all();
  return rows
    .map((r) => getBookingByCode(String(r.booking_code)))
    .filter((b): b is BookingWithDetails => b !== null);
}

export function listBlockedSlots(): BlockedSlot[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM blocked_slots ORDER BY start_at ASC").all();
  return rows.map(mapBlockedSlot);
}

export function createBlockedSlot(input: {
  vehicleId: string;
  startAt: string;
  endAt: string;
  reason: BlockedSlot["reason"];
  notes?: string;
}): { ok: true; slot: BlockedSlot } | { ok: false; error: string } {
  const db = getDb();
  const availability = checkVehicleAvailability(input.vehicleId, input.startAt, input.endAt);
  if (!availability.available) {
    return { ok: false, error: availability.conflictReason || "Overlaps with existing booking." };
  }

  const id = `blk-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO blocked_slots (id, vehicle_id, start_at, end_at, reason, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, input.vehicleId, input.startAt, input.endAt, input.reason, input.notes ?? "", nowIso);

  const row = db.prepare("SELECT * FROM blocked_slots WHERE id = ?").get(id);
  return { ok: true, slot: mapBlockedSlot(row!) };
}

export function deleteBlockedSlot(id: string): boolean {
  const db = getDb();
  const res = db.prepare("DELETE FROM blocked_slots WHERE id = ?").run(id);
  return Number(res.changes) > 0;
}

export function updateBookingStatusAdmin(
  bookingId: string,
  action: "approve" | "reject" | "pickup" | "complete" | "cancel"
): BookingWithDetails | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM bookings WHERE id = ?").get(bookingId);
  if (!row) return null;

  const booking = mapBooking(row);

  if (action === "approve") {
    db.prepare("UPDATE bookings SET status = 'confirmed', payment_status = 'captured' WHERE id = ?").run(
      bookingId
    );
    db.prepare("UPDATE customers SET kyc_status = 'verified' WHERE id = ?").run(booking.customerId);
  } else if (action === "reject") {
    db.prepare("UPDATE bookings SET status = 'cancelled', payment_status = 'refunded' WHERE id = ?").run(
      bookingId
    );
    db.prepare("UPDATE customers SET kyc_status = 'rejected' WHERE id = ?").run(booking.customerId);
  } else if (action === "pickup") {
    db.prepare("UPDATE bookings SET status = 'active' WHERE id = ?").run(bookingId);
  } else if (action === "complete") {
    db.prepare("UPDATE bookings SET status = 'completed' WHERE id = ?").run(bookingId);
    db.prepare("UPDATE vehicles SET trip_count = trip_count + 1 WHERE id = ?").run(booking.vehicleId);
  } else if (action === "cancel") {
    db.prepare("UPDATE bookings SET status = 'cancelled', payment_status = 'refunded' WHERE id = ?").run(
      bookingId
    );
  }

  return getBookingByCode(booking.bookingCode);
}

export function addInspectionLog(input: {
  bookingId: string;
  stage: "pickup" | "return";
  odometerKm: number;
  fuelPercent: number;
  damageNotes: string;
  photoUrls?: string[];
}): Inspection {
  const db = getDb();
  const id = `insp-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO inspections (
      id, booking_id, stage, odometer_km, fuel_percent, damage_notes, photo_urls_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.bookingId,
    input.stage,
    input.odometerKm,
    input.fuelPercent,
    input.damageNotes,
    JSON.stringify(input.photoUrls ?? []),
    nowIso
  );

  const row = db.prepare("SELECT * FROM inspections WHERE id = ?").get(id);
  return mapInspection(row!);
}
