import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { getDataDir } from "./storage-paths";
import type {
  ApprovalStatus,
  BlockedSlot,
  Booking,
  BookingStatus,
  BookingWithDetails,
  Customer,
  GpsBreadcrumb,
  Inspection,
  KycStatus,
  MasterData,
  PaymentMode,
  PlatformSettings,
  TripPhotoSet,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
  Vendor,
} from "./types";
import {
  calculateEndTripCharges,
  type MileagePlanId,
  type PickupType,
  type PricingPlanType,
  type ProtectionTierId,
} from "./pricing";

const DATA_DIR = getDataDir();
const DB_PATH = path.join(DATA_DIR, "own-cars.db");

declare global {
  var __ownCarsDb: DatabaseSync | undefined;
  var __ownCarsSeeded: boolean | undefined;
}

function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function getDb(): DatabaseSync {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!globalThis.__ownCarsDb) {
    const db = new DatabaseSync(DB_PATH);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    initSchema(db);
    globalThis.__ownCarsDb = db;
  }

  if (!globalThis.__ownCarsSeeded) {
    seedIfEmpty(globalThis.__ownCarsDb);
    globalThis.__ownCarsSeeded = true;
  }

  return globalThis.__ownCarsDb;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS vendors (
      id TEXT PRIMARY KEY,
      business_name TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      city TEXT NOT NULL DEFAULT 'Bengaluru',
      id_proof_path TEXT NOT NULL DEFAULT '',
      address_proof_path TEXT NOT NULL DEFAULT '',
      bank_account_name TEXT NOT NULL DEFAULT '',
      bank_account_number TEXT NOT NULL DEFAULT '',
      bank_ifsc TEXT NOT NULL DEFAULT '',
      commission_percent REAL NOT NULL DEFAULT 15,
      kyc_status TEXT NOT NULL DEFAULT 'pending',
      rating REAL NOT NULL DEFAULT 4.9,
      can_manage_pricing INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      vendor_id TEXT NOT NULL DEFAULT 'vnd-1',
      city TEXT NOT NULL DEFAULT 'Bengaluru',
      brand TEXT NOT NULL DEFAULT '',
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
      hourly_rate REAL NOT NULL DEFAULT 450,
      base_daily_rate REAL NOT NULL,
      weekend_daily_rate REAL NOT NULL,
      outstation_daily_rate REAL NOT NULL DEFAULT 3800,
      package_8hr_rate REAL NOT NULL DEFAULT 2200,
      km_limit_daily INTEGER NOT NULL DEFAULT 250,
      extra_km_rate REAL NOT NULL DEFAULT 12,
      security_deposit REAL NOT NULL,
      turnaround_buffer_mins INTEGER NOT NULL DEFAULT 120,
      approval_status TEXT NOT NULL DEFAULT 'approved',
      status TEXT NOT NULL DEFAULT 'active',
      rc_book_path TEXT NOT NULL DEFAULT '/demo-kyc-id.svg',
      insurance_path TEXT NOT NULL DEFAULT '/demo-kyc-id.svg',
      puc_path TEXT NOT NULL DEFAULT '/demo-kyc-id.svg',
      image_url TEXT NOT NULL,
      interior_image_url TEXT NOT NULL DEFAULT '',
      tagline TEXT NOT NULL,
      highlights_json TEXT NOT NULL,
      gps_lat REAL NOT NULL DEFAULT 12.9716,
      gps_lng REAL NOT NULL DEFAULT 77.6412,
      odometer_km INTEGER NOT NULL DEFAULT 12000,
      rating REAL NOT NULL DEFAULT 4.9,
      trip_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      email TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Bengaluru',
      license_number TEXT NOT NULL,
      govt_id_type TEXT NOT NULL DEFAULT 'Aadhaar',
      license_image_path TEXT NOT NULL DEFAULT '',
      govt_id_image_path TEXT NOT NULL DEFAULT '',
      kyc_status TEXT NOT NULL DEFAULT 'pending',
      is_blocked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      booking_code TEXT UNIQUE NOT NULL,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
      vendor_id TEXT NOT NULL DEFAULT 'vnd-1',
      customer_id TEXT NOT NULL REFERENCES customers(id),
      city TEXT NOT NULL DEFAULT 'Bengaluru',
      pickup_at TEXT NOT NULL,
      return_at TEXT NOT NULL,
      pickup_type TEXT NOT NULL DEFAULT 'hub',
      delivery_address TEXT NOT NULL DEFAULT '',
      pricing_plan TEXT NOT NULL DEFAULT 'daily',
      mileage_plan TEXT NOT NULL DEFAULT 'standard_250',
      protection_tier TEXT NOT NULL DEFAULT 'standard',
      child_seat INTEGER NOT NULL DEFAULT 0,
      rental_amount REAL NOT NULL,
      deposit_amount REAL NOT NULL,
      payment_mode TEXT NOT NULL DEFAULT 'online',
      payment_method TEXT NOT NULL DEFAULT 'UPI',
      payment_status TEXT NOT NULL DEFAULT 'authorized',
      status TEXT NOT NULL DEFAULT 'pending_approval',
      source TEXT NOT NULL DEFAULT 'web',
      notes TEXT NOT NULL DEFAULT '',
      start_photos_json TEXT NOT NULL DEFAULT '',
      start_trip_approved INTEGER NOT NULL DEFAULT 0,
      end_photos_json TEXT NOT NULL DEFAULT '',
      start_odometer_km INTEGER NOT NULL DEFAULT 0,
      end_odometer_km INTEGER NOT NULL DEFAULT 0,
      extra_km_charge REAL NOT NULL DEFAULT 0,
      late_fee_charge REAL NOT NULL DEFAULT 0,
      damage_charge REAL NOT NULL DEFAULT 0,
      extended_hours INTEGER NOT NULL DEFAULT 0,
      extension_charge REAL NOT NULL DEFAULT 0,
      due_amount REAL NOT NULL DEFAULT 0,
      due_paid INTEGER NOT NULL DEFAULT 0,
      commission_percent REAL NOT NULL DEFAULT 15,
      admin_commission_amount REAL NOT NULL DEFAULT 0,
      vendor_payable_amount REAL NOT NULL DEFAULT 0,
      settlement_status TEXT NOT NULL DEFAULT 'pending',
      gps_lat REAL NOT NULL DEFAULT 12.9716,
      gps_lng REAL NOT NULL DEFAULT 77.6412,
      gps_distance_km REAL NOT NULL DEFAULT 0,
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

    CREATE TABLE IF NOT EXISTS platform_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      global_commission_percent REAL NOT NULL DEFAULT 15,
      default_extra_km_rate REAL NOT NULL DEFAULT 12,
      default_late_fee_per_hour REAL NOT NULL DEFAULT 250,
      default_delivery_fee REAL NOT NULL DEFAULT 499,
      damage_penalty_min REAL NOT NULL DEFAULT 1500
    );

    CREATE TABLE IF NOT EXISTS master_data (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      value TEXT NOT NULL,
      UNIQUE(kind, value)
    );
  `);

  // Safe migrations for any existing local own-cars.db
  ensureColumn(db, "vehicles", "vendor_id", "TEXT NOT NULL DEFAULT 'vnd-1'");
  ensureColumn(db, "vehicles", "city", "TEXT NOT NULL DEFAULT 'Bengaluru'");
  ensureColumn(db, "vehicles", "brand", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "vehicles", "hourly_rate", "REAL NOT NULL DEFAULT 450");
  ensureColumn(db, "vehicles", "outstation_daily_rate", "REAL NOT NULL DEFAULT 3800");
  ensureColumn(db, "vehicles", "package_8hr_rate", "REAL NOT NULL DEFAULT 2200");
  ensureColumn(db, "vehicles", "km_limit_daily", "INTEGER NOT NULL DEFAULT 250");
  ensureColumn(db, "vehicles", "extra_km_rate", "REAL NOT NULL DEFAULT 12");
  ensureColumn(db, "vehicles", "approval_status", "TEXT NOT NULL DEFAULT 'approved'");
  ensureColumn(db, "vehicles", "rc_book_path", "TEXT NOT NULL DEFAULT '/demo-kyc-id.svg'");
  ensureColumn(db, "vehicles", "insurance_path", "TEXT NOT NULL DEFAULT '/demo-kyc-id.svg'");
  ensureColumn(db, "vehicles", "puc_path", "TEXT NOT NULL DEFAULT '/demo-kyc-id.svg'");
  ensureColumn(db, "vehicles", "interior_image_url", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "vehicles", "gps_lat", "REAL NOT NULL DEFAULT 12.9716");
  ensureColumn(db, "vehicles", "gps_lng", "REAL NOT NULL DEFAULT 77.6412");
  ensureColumn(db, "vehicles", "odometer_km", "INTEGER NOT NULL DEFAULT 12000");

  ensureColumn(db, "customers", "city", "TEXT NOT NULL DEFAULT 'Bengaluru'");
  ensureColumn(db, "customers", "is_blocked", "INTEGER NOT NULL DEFAULT 0");

  ensureColumn(db, "bookings", "vendor_id", "TEXT NOT NULL DEFAULT 'vnd-1'");
  ensureColumn(db, "bookings", "city", "TEXT NOT NULL DEFAULT 'Bengaluru'");
  ensureColumn(db, "bookings", "pricing_plan", "TEXT NOT NULL DEFAULT 'daily'");
  ensureColumn(db, "bookings", "payment_mode", "TEXT NOT NULL DEFAULT 'online'");
  ensureColumn(db, "bookings", "start_photos_json", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "bookings", "start_trip_approved", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "end_photos_json", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "bookings", "start_odometer_km", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "end_odometer_km", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "extra_km_charge", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "late_fee_charge", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "damage_charge", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "extended_hours", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "extension_charge", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "due_amount", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "due_paid", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "commission_percent", "REAL NOT NULL DEFAULT 15");
  ensureColumn(db, "bookings", "admin_commission_amount", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "vendor_payable_amount", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "settlement_status", "TEXT NOT NULL DEFAULT 'pending'");
  ensureColumn(db, "bookings", "gps_lat", "REAL NOT NULL DEFAULT 12.9716");
  ensureColumn(db, "bookings", "gps_lng", "REAL NOT NULL DEFAULT 77.6412");
  ensureColumn(db, "bookings", "gps_distance_km", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "fines_charge", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "fuel_diff_charge", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "bookings", "pickup_hub_label", "TEXT NOT NULL DEFAULT 'Indiranagar 100ft Hub'");
  ensureColumn(db, "bookings", "gps_history_json", "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, "bookings", "cod_collected", "INTEGER NOT NULL DEFAULT 0");

  ensureColumn(db, "platform_settings", "cod_enabled", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "platform_settings", "fuel_diff_rate_per_percent", "REAL NOT NULL DEFAULT 60");

  db.exec(`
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
  const nowIso = new Date().toISOString();

  // Seed platform settings
  const settingsCnt = db.prepare("SELECT COUNT(*) as cnt FROM platform_settings").get() as {
    cnt: number;
  };
  if (!settingsCnt || settingsCnt.cnt === 0) {
    db.prepare(`
      INSERT INTO platform_settings (
        id, global_commission_percent, default_extra_km_rate,
        default_late_fee_per_hour, default_delivery_fee, damage_penalty_min
      ) VALUES (1, 15, 12, 250, 499, 1500)
    `).run();
  }

  // Seed Master Data
  const masterCnt = db.prepare("SELECT COUNT(*) as cnt FROM master_data").get() as { cnt: number };
  if (!masterCnt || masterCnt.cnt === 0) {
    const insertMaster = db.prepare(
      "INSERT OR IGNORE INTO master_data (id, kind, value) VALUES (?, ?, ?)"
    );
    const items: Array<[string, string]> = [
      ["city", "Bengaluru"],
      ["city", "Pune"],
      ["city", "Mysuru"],
      ["city", "Goa"],
      ["city", "Hyderabad"],
      ["brand", "Tata"],
      ["brand", "Kia"],
      ["brand", "Mahindra"],
      ["brand", "Hyundai"],
      ["brand", "Maruti Suzuki"],
      ["brand", "Toyota"],
      ["brand", "Honda"],
      ["model", "Tiago"],
      ["model", "Sonet"],
      ["model", "XUV 7XO"],
      ["model", "Creta"],
      ["model", "Ertiga"],
      ["model", "Carens"],
      ["model", "Thar"],
      ["model", "Baleno"],
      ["model", "Fronx"],
      ["category", "SUV"],
      ["category", "MPV"],
      ["category", "Hatchback"],
      ["category", "Sedan"],
      ["category", "EV"],
      ["category", "Luxury"],
      ["fuel", "Petrol"],
      ["fuel", "Diesel"],
      ["fuel", "Petrol + CNG"],
      ["fuel", "Hybrid"],
      ["fuel", "Electric"],
    ];
    items.forEach(([kind, val], idx) => insertMaster.run(`mst-${idx + 1}`, kind, val));
  }

  // Seed Vendors
  const vendorCnt = db.prepare("SELECT COUNT(*) as cnt FROM vendors").get() as { cnt: number };
  if (!vendorCnt || vendorCnt.cnt === 0) {
    const insVendor = db.prepare(`
      INSERT INTO vendors (
        id, business_name, owner_name, phone, email, city,
        id_proof_path, address_proof_path, bank_account_name,
        bank_account_number, bank_ifsc, commission_percent, kyc_status,
        rating, can_manage_pricing, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insVendor.run(
      "vnd-1",
      "OWNCARS Flagship Garage",
      "Vikram Shetty",
      "+91 98450 12345",
      "vendor@owncars.in",
      "Bengaluru",
      "/demo-kyc-dl.svg",
      "/demo-kyc-id.svg",
      "OWNCARS Mobility LLP",
      "XXXX-XXXX-8841",
      "HDFC0000412",
      15,
      "verified",
      4.95,
      1,
      nowIso
    );
    insVendor.run(
      "vnd-2",
      "Apex Wheels Indiranagar",
      "Nikhil Gowda",
      "+91 98860 55412",
      "apex@owncars.in",
      "Bengaluru",
      "/demo-kyc-dl.svg",
      "/demo-kyc-id.svg",
      "Apex Wheels Pvt Ltd",
      "XXXX-XXXX-3190",
      "ICIC0000188",
      18,
      "verified",
      4.88,
      1,
      nowIso
    );
    insVendor.run(
      "vnd-3",
      "Coastal Cruise Goa",
      "Rhea Fernandes",
      "+91 97650 22190",
      "coastal@owncars.in",
      "Goa",
      "/demo-kyc-dl.svg",
      "/demo-kyc-id.svg",
      "Rhea Fernandes",
      "XXXX-XXXX-7723",
      "SBIN0001045",
      15,
      "pending",
      4.8,
      1,
      nowIso
    );
  }

  const vehicles = [
    {
      id: "veh-1",
      vendorId: "vnd-1",
      city: "Bengaluru",
      brand: "Tata",
      slug: "tata-tiago-2026-petrol",
      makeModel: "Tata Tiago",
      trim: "2026 Model • Petrol",
      year: 2026,
      color: "Pristine Silver",
      licensePlate: "KA-03-OC-4011",
      category: "Hatchback",
      transmission: "Manual",
      fuelType: "Petrol",
      seats: 5,
      luggageBags: 2,
      hourlyRate: 310,
      baseDailyRate: 2500,
      weekendDailyRate: 3000,
      outstationDailyRate: 3000,
      package8hrRate: 1700,
      kmLimitDaily: 250,
      extraKmRate: 10,
      securityDeposit: 5000,
      turnaroundBufferMins: 120,
      imageUrl: "/cars/tata-tiago.jpg",
      tagline: "Brand New Tata Tiago 2026 Model in Petrol — crisp city economy and 4-star GNCAP build.",
      highlights: ["2026 Model", "Petrol", "5 Seater", "City Friendly"],
      gpsLat: 12.9784,
      gpsLng: 77.6408,
      odometerKm: 1850,
      rating: 4.92,
      tripCount: 18,
    },
    {
      id: "veh-2",
      vendorId: "vnd-1",
      city: "Bengaluru",
      brand: "Kia",
      slug: "kia-sonet-2026-auto",
      makeModel: "Kia Sonet",
      trim: "Automatic Petrol 2026 Model",
      year: 2026,
      color: "Glacier White Pearl",
      licensePlate: "KA-03-OC-4012",
      category: "SUV",
      transmission: "Automatic",
      fuelType: "Petrol",
      seats: 5,
      luggageBags: 3,
      hourlyRate: 500,
      baseDailyRate: 4000,
      weekendDailyRate: 4500,
      outstationDailyRate: 4500,
      package8hrRate: 2600,
      kmLimitDaily: 250,
      extraKmRate: 12,
      securityDeposit: 7500,
      turnaroundBufferMins: 120,
      imageUrl: "/cars/kia-sonet.jpg",
      tagline: "Brand new Kia Sonet in Automatic Petrol (2026 Model) — smooth city & highway automatic drive.",
      highlights: ["2026 Model", "Automatic Petrol", "Compact SUV", "FASTag Active"],
      gpsLat: 12.9719,
      gpsLng: 77.6412,
      odometerKm: 1420,
      rating: 4.96,
      tripCount: 22,
    },
    {
      id: "veh-3",
      vendorId: "vnd-1",
      city: "Bengaluru",
      brand: "Mahindra",
      slug: "xuv-7xo-2026-diesel",
      makeModel: "Mahindra XUV 7XO",
      trim: "2026 Diesel • 7 Seater",
      year: 2026,
      color: "Midnight Black",
      licensePlate: "MH-14-NP-0874",
      category: "SUV",
      transmission: "Automatic",
      fuelType: "Diesel",
      seats: 7,
      luggageBags: 5,
      hourlyRate: 690,
      baseDailyRate: 5500,
      weekendDailyRate: 6000,
      outstationDailyRate: 6000,
      package8hrRate: 3600,
      kmLimitDaily: 250,
      extraKmRate: 16,
      securityDeposit: 10000,
      turnaroundBufferMins: 150,
      imageUrl: "/cars/xuv-7xo.jpg",
      tagline: "XUV 7XO 2026 Diesel — Premium SUV 7 Seater Brand new with commanding torque & panoramic cabin.",
      highlights: ["2026 Model", "7 Seater SUV", "Diesel Power", "Premium Cabin"],
      gpsLat: 12.9665,
      gpsLng: 77.6388,
      odometerKm: 3120,
      rating: 4.98,
      tripCount: 16,
    },
    {
      id: "veh-4",
      vendorId: "vnd-1",
      city: "Bengaluru",
      brand: "Hyundai",
      slug: "hyundai-creta-diesel-2025",
      makeModel: "Hyundai Creta",
      trim: "Diesel Top Model 2025 • Sunroof",
      year: 2025,
      color: "Abyss Black",
      licensePlate: "KA-03-OC-4014",
      category: "SUV",
      transmission: "Automatic",
      fuelType: "Diesel",
      seats: 5,
      luggageBags: 4,
      hourlyRate: 560,
      baseDailyRate: 4500,
      weekendDailyRate: 5000,
      outstationDailyRate: 5000,
      package8hrRate: 2950,
      kmLimitDaily: 250,
      extraKmRate: 14,
      securityDeposit: 8000,
      turnaroundBufferMins: 120,
      imageUrl: "/cars/hyundai-creta.png",
      tagline: "Hyundai Creta Diesel Top Model 2025 with panoramic sunroof and 22–24 km/l average.",
      highlights: ["Top Model 2025", "Panoramic Sunroof", "22–24 km/l Avg", "Diesel"],
      gpsLat: 12.9352,
      gpsLng: 77.6245,
      odometerKm: 14280,
      rating: 4.95,
      tripCount: 44,
    },
    {
      id: "veh-5",
      vendorId: "vnd-2",
      city: "Bengaluru",
      brand: "Maruti Suzuki",
      slug: "maruti-ertiga-top-cng-white",
      makeModel: "Maruti Suzuki Ertiga",
      trim: "Top Model Petrol + CNG • 7 Seater",
      year: 2025,
      color: "Pearl Arctic White",
      licensePlate: "KA-03-OC-4015",
      category: "MPV",
      transmission: "Manual",
      fuelType: "Petrol + CNG",
      seats: 7,
      luggageBags: 4,
      hourlyRate: 500,
      baseDailyRate: 4000,
      weekendDailyRate: 4500,
      outstationDailyRate: 4500,
      package8hrRate: 2600,
      kmLimitDaily: 250,
      extraKmRate: 12,
      securityDeposit: 7500,
      turnaroundBufferMins: 120,
      imageUrl: "/cars/ertiga-white.jpg",
      tagline: "Maruti Suzuki Ertiga Top Model Petrol + CNG — ultra-economical 7-seater tourer for families.",
      highlights: ["Top Model", "Petrol + CNG", "7 Seater MPV", "Dual AC Vents"],
      gpsLat: 12.9756,
      gpsLng: 77.6066,
      odometerKm: 9300,
      rating: 4.91,
      tripCount: 31,
    },
    {
      id: "veh-6",
      vendorId: "vnd-2",
      city: "Bengaluru",
      brand: "Kia",
      slug: "kia-carens-2025",
      makeModel: "Kia Carens",
      trim: "2025 Model • 7 Seater",
      year: 2025,
      color: "Intense Red",
      licensePlate: "KA-03-OC-4016",
      category: "MPV",
      transmission: "Manual",
      fuelType: "Diesel",
      seats: 7,
      luggageBags: 4,
      hourlyRate: 625,
      baseDailyRate: 5000,
      weekendDailyRate: 5500,
      outstationDailyRate: 5500,
      package8hrRate: 3250,
      kmLimitDaily: 250,
      extraKmRate: 14,
      securityDeposit: 8500,
      turnaroundBufferMins: 120,
      imageUrl: "/cars/kia-carens.jpg",
      tagline: "Kia Carens 2025 Model — spacious 3-row family MPV with roof AC & generous boot space.",
      highlights: ["2025 Model", "7 Seater MPV", "Roof-Mounted AC", "6 Airbags"],
      gpsLat: 12.9592,
      gpsLng: 77.6974,
      odometerKm: 11200,
      rating: 4.94,
      tripCount: 27,
    },
    {
      id: "veh-7",
      vendorId: "vnd-1",
      city: "Bengaluru",
      brand: "Mahindra",
      slug: "mahindra-thar-2025",
      makeModel: "Mahindra Thar",
      trim: "2025 Model • Hardtop 4x4",
      year: 2025,
      color: "Napoli Black",
      licensePlate: "KA-03-OC-4017",
      category: "SUV",
      transmission: "Automatic",
      fuelType: "Diesel",
      seats: 4,
      luggageBags: 2,
      hourlyRate: 625,
      baseDailyRate: 5000,
      weekendDailyRate: 5500,
      outstationDailyRate: 5500,
      package8hrRate: 3250,
      kmLimitDaily: 250,
      extraKmRate: 15,
      securityDeposit: 10000,
      turnaroundBufferMins: 120,
      imageUrl: "/cars/mahindra-thar.jpg",
      tagline: "Brand New Mahindra Thar 2025 Model — commanding black 4x4 SUV built for ghats & getaways.",
      highlights: ["Brand New 2025", "4x4 Capability", "Hardtop", "All-Terrain Stance"],
      gpsLat: 12.9279,
      gpsLng: 77.6271,
      odometerKm: 4850,
      rating: 4.97,
      tripCount: 35,
    },
    {
      id: "veh-8",
      vendorId: "vnd-2",
      city: "Bengaluru",
      brand: "Maruti Suzuki",
      slug: "maruti-baleno-2025-cng",
      makeModel: "Maruti Suzuki Baleno",
      trim: "2025 CNG + Petrol",
      year: 2025,
      color: "Pearl Arctic White",
      licensePlate: "MH-12-TR-0918",
      category: "Hatchback",
      transmission: "Manual",
      fuelType: "Petrol + CNG",
      seats: 5,
      luggageBags: 3,
      hourlyRate: 340,
      baseDailyRate: 2700,
      weekendDailyRate: 3000,
      outstationDailyRate: 3000,
      package8hrRate: 1800,
      kmLimitDaily: 250,
      extraKmRate: 10,
      securityDeposit: 5000,
      turnaroundBufferMins: 120,
      imageUrl: "/cars/maruti-baleno.jpg",
      tagline: "Brand New Car Maruti Suzuki Baleno 2025 CNG + Petrol — refined hatch with 30+ km/kg CNG range.",
      highlights: ["2025 Model", "CNG + Petrol", "Touchscreen", "30+ km/kg CNG"],
      gpsLat: 12.985,
      gpsLng: 77.636,
      odometerKm: 6700,
      rating: 4.9,
      tripCount: 29,
    },
    {
      id: "veh-9",
      vendorId: "vnd-2",
      city: "Bengaluru",
      brand: "Maruti Suzuki",
      slug: "maruti-ertiga-cng-black",
      makeModel: "Maruti Suzuki Ertiga",
      trim: "Petrol + CNG • 7 Seater",
      year: 2025,
      color: "Pearl Midnight Black",
      licensePlate: "KA-03-OC-4019",
      category: "MPV",
      transmission: "Manual",
      fuelType: "Petrol + CNG",
      seats: 7,
      luggageBags: 4,
      hourlyRate: 440,
      baseDailyRate: 3499,
      weekendDailyRate: 4000,
      outstationDailyRate: 4000,
      package8hrRate: 2300,
      kmLimitDaily: 250,
      extraKmRate: 12,
      securityDeposit: 7000,
      turnaroundBufferMins: 120,
      imageUrl: "/cars/ertiga-black.jpg",
      tagline: "Maruti Suzuki Ertiga PETROL+CNG in Midnight Black — unbeatable 7-seater group travel value.",
      highlights: ["Petrol + CNG", "7 Seater", "Value Pick", "Ample Luggage"],
      gpsLat: 12.9698,
      gpsLng: 77.6499,
      odometerKm: 12400,
      rating: 4.88,
      tripCount: 41,
    },
    {
      id: "veh-10",
      vendorId: "vnd-1",
      city: "Bengaluru",
      brand: "Maruti Suzuki",
      slug: "maruti-fronx-2025",
      makeModel: "Maruti Suzuki Fronx",
      trim: "April 2025 Model • Petrol",
      year: 2025,
      color: "Grandeur Grey",
      licensePlate: "KA-03-OC-4020",
      category: "SUV",
      transmission: "Manual",
      fuelType: "Petrol",
      seats: 5,
      luggageBags: 3,
      hourlyRate: 310,
      baseDailyRate: 2500,
      weekendDailyRate: 2800,
      outstationDailyRate: 2800,
      package8hrRate: 1700,
      kmLimitDaily: 250,
      extraKmRate: 10,
      securityDeposit: 5000,
      turnaroundBufferMins: 120,
      imageUrl: "/cars/maruti-fronx.jpg",
      tagline: "Brand New Car April 2025 Model Maruti Suzuki Fronx — sporty crossover stance & peppy drive.",
      highlights: ["April 2025 Model", "Petrol", "Coupe SUV", "Wireless CarPlay"],
      gpsLat: 12.9718,
      gpsLng: 77.641,
      odometerKm: 3900,
      rating: 4.93,
      tripCount: 25,
    },
  ];

  const existingCheck = db.prepare("SELECT COUNT(*) as cnt FROM vehicles").get() as { cnt: number };
  if (existingCheck && existingCheck.cnt > 0) {
    // Migrate legacy initial demo fleet to the updated OWNCARS 10-car roster if detected
    const legacyVeh1 = db.prepare("SELECT slug FROM vehicles WHERE id = 'veh-1'").get() as
      | { slug?: string }
      | undefined;
    if (legacyVeh1?.slug === "mahindra-thar-roxx-ax7l") {
      const updVeh = db.prepare(`
        UPDATE vehicles SET
          vendor_id = ?, city = ?, brand = ?, slug = ?, make_model = ?, trim = ?, year = ?, color = ?,
          license_plate = ?, category = ?, transmission = ?, fuel_type = ?, seats = ?, luggage_bags = ?,
          hourly_rate = ?, base_daily_rate = ?, weekend_daily_rate = ?, outstation_daily_rate = ?,
          package_8hr_rate = ?, km_limit_daily = ?, extra_km_rate = ?, security_deposit = ?,
          turnaround_buffer_mins = ?, image_url = ?, tagline = ?, highlights_json = ?,
          gps_lat = ?, gps_lng = ?, odometer_km = ?, rating = ?, trip_count = ?
        WHERE id = ?
      `);
      for (const v of vehicles) {
        updVeh.run(
          v.vendorId,
          v.city,
          v.brand,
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
          v.hourlyRate,
          v.baseDailyRate,
          v.weekendDailyRate,
          v.outstationDailyRate,
          v.package8hrRate,
          v.kmLimitDaily,
          v.extraKmRate,
          v.securityDeposit,
          v.turnaroundBufferMins,
          v.imageUrl,
          v.tagline,
          JSON.stringify(v.highlights),
          v.gpsLat,
          v.gpsLng,
          v.odometerKm,
          v.rating,
          v.tripCount,
          v.id
        );
      }
      db.prepare("DELETE FROM master_data WHERE kind IN ('brand', 'model', 'category', 'fuel')").run();
      const insMaster = db.prepare(
        "INSERT OR IGNORE INTO master_data (id, kind, value) VALUES (?, ?, ?)"
      );
      const refreshedItems: Array<[string, string]> = [
        ["brand", "Tata"],
        ["brand", "Kia"],
        ["brand", "Mahindra"],
        ["brand", "Hyundai"],
        ["brand", "Maruti Suzuki"],
        ["model", "Tiago"],
        ["model", "Sonet"],
        ["model", "XUV 7XO"],
        ["model", "Creta"],
        ["model", "Ertiga"],
        ["model", "Carens"],
        ["model", "Thar"],
        ["model", "Baleno"],
        ["model", "Fronx"],
        ["category", "SUV"],
        ["category", "MPV"],
        ["category", "Hatchback"],
        ["category", "Sedan"],
        ["fuel", "Petrol"],
        ["fuel", "Diesel"],
        ["fuel", "Petrol + CNG"],
      ];
      refreshedItems.forEach(([k, v], i) => insMaster.run(`mst-sync-${i + 1}`, k, v));
    }
    return;
  }

  const insertVeh = db.prepare(`
    INSERT INTO vehicles (
      id, vendor_id, city, brand, slug, make_model, trim, year, color, license_plate, category,
      transmission, fuel_type, seats, luggage_bags, hourly_rate, base_daily_rate,
      weekend_daily_rate, outstation_daily_rate, package_8hr_rate, km_limit_daily, extra_km_rate,
      security_deposit, turnaround_buffer_mins, approval_status, status,
      rc_book_path, insurance_path, puc_path, image_url, interior_image_url, tagline,
      highlights_json, gps_lat, gps_lng, odometer_km, rating, trip_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 'active', '/demo-kyc-id.svg', '/demo-kyc-id.svg', '/demo-kyc-id.svg', ?, '', ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const v of vehicles) {
    insertVeh.run(
      v.id,
      v.vendorId,
      v.city,
      v.brand,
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
      v.hourlyRate,
      v.baseDailyRate,
      v.weekendDailyRate,
      v.outstationDailyRate,
      v.package8hrRate,
      v.kmLimitDaily,
      v.extraKmRate,
      v.securityDeposit,
      v.turnaroundBufferMins,
      v.imageUrl,
      v.tagline,
      JSON.stringify(v.highlights),
      v.gpsLat,
      v.gpsLng,
      v.odometerKm,
      v.rating,
      v.tripCount
    );
  }

  const now = new Date();
  const insertCust = db.prepare(`
    INSERT INTO customers (
      id, full_name, phone, email, city, license_number, govt_id_type,
      license_image_path, govt_id_image_path, kyc_status, is_blocked, created_at
    ) VALUES (?, ?, ?, ?, 'Bengaluru', ?, ?, ?, ?, ?, 0, ?)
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
    nowIso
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
    nowIso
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
    nowIso
  );

  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      id, booking_code, vehicle_id, vendor_id, customer_id, city, pickup_at, return_at,
      pickup_type, delivery_address, pricing_plan, mileage_plan, protection_tier, child_seat,
      rental_amount, deposit_amount, payment_mode, payment_method, payment_status, status,
      source, notes, start_photos_json, start_trip_approved, end_photos_json,
      start_odometer_km, end_odometer_km, extra_km_charge, late_fee_charge, damage_charge,
      extended_hours, extension_charge, due_amount, due_paid,
      commission_percent, admin_commission_amount, vendor_payable_amount, settlement_status,
      gps_lat, gps_lng, gps_distance_km, created_at
    ) VALUES (?, ?, ?, ?, ?, 'Bengaluru', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Sample 1: Confirmed booking (ready for 4-photo Start Trip flow!)
  insertBooking.run(
    "bkg-1",
    "OC-2041",
    "veh-1",
    "vnd-1",
    "cust-1",
    addDaysIso(now, 1, 9),
    addDaysIso(now, 3, 18),
    "hub",
    "",
    "daily",
    "extended_400",
    "peace_of_mind",
    0,
    14490,
    10000,
    "online",
    "UPI",
    "captured",
    "confirmed",
    "web",
    "Weekend Coorg trip — ready for 4 start-trip photos.",
    "",
    0,
    "",
    8420,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    15,
    2174,
    12316,
    "pending",
    12.9784,
    77.6408,
    0,
    nowIso
  );

  // Sample 2: Pending Approval
  insertBooking.run(
    "bkg-2",
    "OC-2042",
    "veh-7",
    "vnd-1",
    "cust-2",
    addDaysIso(now, 2, 10),
    addDaysIso(now, 4, 10),
    "delivery",
    "12th Main Rd, Koramangala 4th Block, Bengaluru",
    "daily",
    "standard_250",
    "zero_deductible",
    0,
    9972,
    8000,
    "online",
    "UPI",
    "authorized",
    "pending_approval",
    "web",
    "First-time customer — KYC awaiting approval.",
    "",
    0,
    "",
    10840,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    15,
    1496,
    8476,
    "pending",
    12.9279,
    77.6271,
    0,
    nowIso
  );

  // Sample 3: Active Trip with 4 start photos approved & live GPS telemetry!
  const sampleStartPhotos: TripPhotoSet = {
    front: "/cars/hyundai-creta.png",
    rear: "/cars/hyundai-creta.png",
    dashboardKm: "/demo-kyc-dl.svg",
    fuelLevel: "/demo-kyc-id.svg",
    uploadedAt: nowIso,
  };
  insertBooking.run(
    "bkg-3",
    "OC-2040",
    "veh-4",
    "vnd-1",
    "cust-3",
    addDaysIso(now, -1, 10),
    addDaysIso(now, 1, 16),
    "hub",
    "",
    "daily",
    "unlimited",
    "standard",
    1,
    11235,
    7500,
    "online",
    "Card",
    "captured",
    "active",
    "admin_manual",
    "Active trip with GPS tracking & 4-photo start verified.",
    JSON.stringify(sampleStartPhotos),
    1,
    "",
    14280,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    15,
    1685,
    9550,
    "pending",
    12.9352,
    77.6245,
    148.6,
    nowIso
  );

  // Sample 4: Completed booking (Apex Wheels vendor) with extra KM & invoice
  insertBooking.run(
    "bkg-4",
    "OC-2038",
    "veh-5",
    "vnd-2",
    "cust-1",
    addDaysIso(now, -5, 10),
    addDaysIso(now, -3, 10),
    "hub",
    "",
    "outstation",
    "standard_250",
    "standard",
    0,
    7140,
    7500,
    "online",
    "UPI",
    "captured",
    "completed",
    "web",
    "Completed Chikmagalur trip — 42 extra km settled.",
    JSON.stringify(sampleStartPhotos),
    1,
    JSON.stringify(sampleStartPhotos),
    8758,
    9300,
    462,
    0,
    0,
    0,
    0,
    462,
    1,
    18,
    1368,
    6234,
    "settled",
    12.9756,
    77.6066,
    542,
    nowIso
  );

  db.prepare(`
    INSERT INTO blocked_slots (id, vehicle_id, start_at, end_at, reason, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "blk-1",
    "veh-3",
    addDaysIso(now, 3, 8),
    addDaysIso(now, 4, 18),
    "maintenance",
    "15,000 km scheduled XUV 7XO Diesel inspection & alignment check",
    nowIso
  );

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
    nowIso
  );
}

function mapVendor(row: Record<string, unknown>): Vendor {
  return {
    id: String(row.id),
    businessName: String(row.business_name),
    ownerName: String(row.owner_name),
    phone: String(row.phone),
    email: String(row.email),
    city: String(row.city || "Bengaluru"),
    idProofPath: String(row.id_proof_path || ""),
    addressProofPath: String(row.address_proof_path || ""),
    bankAccountName: String(row.bank_account_name || ""),
    bankAccountNumber: String(row.bank_account_number || ""),
    bankIfsc: String(row.bank_ifsc || ""),
    commissionPercent: Number(row.commission_percent ?? 15),
    kycStatus: (row.kyc_status as KycStatus) ?? "pending",
    rating: Number(row.rating ?? 4.9),
    canManagePricing: Boolean(row.can_manage_pricing ?? 1),
    createdAt: String(row.created_at),
  };
}

function mapVehicle(row: Record<string, unknown>): Vehicle {
  return {
    id: String(row.id),
    vendorId: String(row.vendor_id || "vnd-1"),
    vendorName: row.vendor_name ? String(row.vendor_name) : undefined,
    vendorRating: row.vendor_rating !== undefined ? Number(row.vendor_rating) : undefined,
    city: String(row.city || "Bengaluru"),
    brand: String(row.brand || String(row.make_model).split(" ")[0]),
    slug: String(row.slug),
    makeModel: String(row.make_model),
    trim: String(row.trim),
    year: Number(row.year),
    color: String(row.color),
    licensePlate: String(row.license_plate),
    category: row.category as VehicleCategory,
    transmission: row.transmission as Vehicle["transmission"],
    fuelType: row.fuel_type as Vehicle["fuelType"],
    seats: Number(row.seats),
    luggageBags: Number(row.luggage_bags),
    hourlyRate: Number(row.hourly_rate ?? 450),
    baseDailyRate: Number(row.base_daily_rate),
    weekendDailyRate: Number(row.weekend_daily_rate),
    outstationDailyRate: Number(row.outstation_daily_rate ?? Math.round(Number(row.base_daily_rate) * 1.15)),
    package8hrRate: Number(row.package_8hr_rate ?? Math.round(Number(row.base_daily_rate) * 0.65)),
    kmLimitDaily: Number(row.km_limit_daily ?? 250),
    extraKmRate: Number(row.extra_km_rate ?? 12),
    securityDeposit: Number(row.security_deposit),
    turnaroundBufferMins: Number(row.turnaround_buffer_mins),
    approvalStatus: (row.approval_status as ApprovalStatus) ?? "approved",
    status: row.status as VehicleStatus,
    rcBookPath: String(row.rc_book_path || ""),
    insurancePath: String(row.insurance_path || ""),
    pucPath: String(row.puc_path || ""),
    imageUrl: String(row.image_url),
    interiorImageUrl: String(row.interior_image_url || "/cars/interior-preview.svg"),
    tagline: String(row.tagline),
    highlights: JSON.parse(String(row.highlights_json || "[]")) as string[],
    gpsLat: Number(row.gps_lat ?? 12.9716),
    gpsLng: Number(row.gps_lng ?? 77.6412),
    odometerKm: Number(row.odometer_km ?? 12000),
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
    city: String(row.city || "Bengaluru"),
    licenseNumber: String(row.license_number),
    govtIdType: (row.govt_id_type as Customer["govtIdType"]) ?? "Aadhaar",
    licenseImagePath: String(row.license_image_path ?? ""),
    govtIdImagePath: String(row.govt_id_image_path ?? ""),
    kycStatus: row.kyc_status as KycStatus,
    isBlocked: Boolean(row.is_blocked),
    createdAt: String(row.created_at),
  };
}

function parsePhotos(raw: unknown): TripPhotoSet | null {
  const s = String(raw || "").trim();
  if (!s) return null;
  try {
    return JSON.parse(s) as TripPhotoSet;
  } catch {
    return null;
  }
}

function mapBooking(row: Record<string, unknown>): Booking {
  return {
    id: String(row.id),
    bookingCode: String(row.booking_code),
    vehicleId: String(row.vehicle_id),
    vendorId: String(row.vendor_id || "vnd-1"),
    customerId: String(row.customer_id),
    city: String(row.city || "Bengaluru"),
    pickupAt: String(row.pickup_at),
    returnAt: String(row.return_at),
    pickupType: row.pickup_type as PickupType,
    deliveryAddress: String(row.delivery_address ?? ""),
    pickupHubLabel: String(row.pickup_hub_label || "Indiranagar 100ft Hub"),
    pricingPlan: (row.pricing_plan as PricingPlanType) ?? "daily",
    mileagePlan: row.mileage_plan as MileagePlanId,
    protectionTier: row.protection_tier as ProtectionTierId,
    childSeat: Boolean(row.child_seat),
    rentalAmount: Number(row.rental_amount),
    depositAmount: Number(row.deposit_amount),
    paymentMode: (row.payment_mode as PaymentMode) ?? "online",
    codCollected: Boolean(row.cod_collected),
    paymentMethod: row.payment_method as Booking["paymentMethod"],
    paymentStatus: row.payment_status as Booking["paymentStatus"],
    status: row.status as BookingStatus,
    source: row.source as Booking["source"],
    notes: String(row.notes ?? ""),
    startPhotos: parsePhotos(row.start_photos_json),
    startTripApproved: Boolean(row.start_trip_approved),
    endPhotos: parsePhotos(row.end_photos_json),
    startOdometerKm: Number(row.start_odometer_km ?? 0),
    endOdometerKm: Number(row.end_odometer_km ?? 0),
    extraKmCharge: Number(row.extra_km_charge ?? 0),
    lateFeeCharge: Number(row.late_fee_charge ?? 0),
    damageCharge: Number(row.damage_charge ?? 0),
    finesCharge: Number(row.fines_charge ?? 0),
    fuelDiffCharge: Number(row.fuel_diff_charge ?? 0),
    extendedHours: Number(row.extended_hours ?? 0),
    extensionCharge: Number(row.extension_charge ?? 0),
    dueAmount: Number(row.due_amount ?? 0),
    duePaid: Boolean(row.due_paid),
    commissionPercent: Number(row.commission_percent ?? 15),
    adminCommissionAmount: Number(row.admin_commission_amount ?? 0),
    vendorPayableAmount: Number(row.vendor_payable_amount ?? 0),
    settlementStatus: (row.settlement_status as Booking["settlementStatus"]) ?? "pending",
    gpsLat: Number(row.gps_lat ?? 12.9716),
    gpsLng: Number(row.gps_lng ?? 77.6412),
    gpsDistanceKm: Number(row.gps_distance_km ?? 0),
    gpsHistory: (() => {
      try {
        const parsed = JSON.parse(String(row.gps_history_json || "[]")) as GpsBreadcrumb[];
        if (parsed.length > 0) return parsed;
      } catch {
        // fallback below
      }
      if (row.status === "active" || row.status === "completed") {
        return [
          { lat: 12.9784, lng: 77.6408, timestamp: String(row.pickup_at), speedKmh: 0, label: "Hub Handover" },
          { lat: 12.9612, lng: 77.6387, timestamp: String(row.pickup_at), speedKmh: 42, label: "Domlur Flyover" },
          { lat: Number(row.gps_lat ?? 12.9352), lng: Number(row.gps_lng ?? 77.6245), timestamp: String(row.created_at), speedKmh: 36, label: "Live Ping" },
        ];
      }
      return [];
    })(),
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

// --- Platform Settings & Master Data ---

export function getPlatformSettings(): PlatformSettings {
  const db = getDb();
  const row = db.prepare("SELECT * FROM platform_settings WHERE id = 1").get();
  return {
    globalCommissionPercent: Number(row?.global_commission_percent ?? 15),
    defaultExtraKmRate: Number(row?.default_extra_km_rate ?? 12),
    defaultLateFeePerHour: Number(row?.default_late_fee_per_hour ?? 250),
    defaultDeliveryFee: Number(row?.default_delivery_fee ?? 499),
    damagePenaltyMin: Number(row?.damage_penalty_min ?? 1500),
    codEnabled: row?.cod_enabled === undefined ? true : Boolean(row.cod_enabled),
    fuelDiffRatePerPercent: Number(row?.fuel_diff_rate_per_percent ?? 60),
  };
}

export function updatePlatformSettings(updates: Partial<PlatformSettings>): PlatformSettings {
  const db = getDb();
  const curr = getPlatformSettings();
  db.prepare(`
    UPDATE platform_settings
    SET global_commission_percent = ?, default_extra_km_rate = ?,
        default_late_fee_per_hour = ?, default_delivery_fee = ?, damage_penalty_min = ?,
        cod_enabled = ?, fuel_diff_rate_per_percent = ?
    WHERE id = 1
  `).run(
    updates.globalCommissionPercent ?? curr.globalCommissionPercent,
    updates.defaultExtraKmRate ?? curr.defaultExtraKmRate,
    updates.defaultLateFeePerHour ?? curr.defaultLateFeePerHour,
    updates.defaultDeliveryFee ?? curr.defaultDeliveryFee,
    updates.damagePenaltyMin ?? curr.damagePenaltyMin,
    updates.codEnabled !== undefined ? (updates.codEnabled ? 1 : 0) : curr.codEnabled ? 1 : 0,
    updates.fuelDiffRatePerPercent ?? curr.fuelDiffRatePerPercent
  );
  return getPlatformSettings();
}

export function getMasterData(): MasterData {
  const db = getDb();
  const rows = db.prepare("SELECT kind, value FROM master_data ORDER BY value ASC").all();
  return {
    cities: rows.filter((r) => r.kind === "city").map((r) => String(r.value)),
    brands: rows.filter((r) => r.kind === "brand").map((r) => String(r.value)),
    models: rows.filter((r) => r.kind === "model").map((r) => String(r.value)),
    categories: rows.filter((r) => r.kind === "category").map((r) => String(r.value)) as VehicleCategory[],
    fuelTypes: rows.filter((r) => r.kind === "fuel").map((r) => String(r.value)) as Vehicle["fuelType"][],
  };
}

export function addMasterItem(
  kind: "city" | "brand" | "model" | "category" | "fuel",
  value: string
) {
  const db = getDb();
  const id = `mst-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare("INSERT OR IGNORE INTO master_data (id, kind, value) VALUES (?, ?, ?)").run(
    id,
    kind,
    value.trim()
  );
  return getMasterData();
}

export function removeMasterItem(kind: string, value: string) {
  const db = getDb();
  db.prepare("DELETE FROM master_data WHERE kind = ? AND value = ?").run(kind, value);
  return getMasterData();
}

// --- Vendors ---

export function listVendors(): Vendor[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM vendors ORDER BY created_at DESC").all();
  return rows.map(mapVendor);
}

export function getVendorById(id: string): Vendor | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM vendors WHERE id = ?").get(id);
  return row ? mapVendor(row) : null;
}

export function getVendorByIdentifier(identifier: string): Vendor | null {
  const db = getDb();
  const cleaned = identifier.trim();
  const row = db
    .prepare(
      `SELECT * FROM vendors
       WHERE LOWER(email) = LOWER(?)
          OR REPLACE(phone, ' ', '') = REPLACE(?, ' ', '')`
    )
    .get(cleaned, cleaned);
  return row ? mapVendor(row) : null;
}

export function createVendorAccount(input: {
  businessName: string;
  ownerName: string;
  phone: string;
  email: string;
  city: string;
  idProofPath?: string;
  addressProofPath?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
}): { ok: true; vendor: Vendor } | { ok: false; error: string } {
  const db = getDb();
  const existing = getVendorByIdentifier(input.email) || getVendorByIdentifier(input.phone);
  if (existing) {
    return { ok: false, error: "A vendor with this email or phone already exists." };
  }

  const settings = getPlatformSettings();
  const id = `vnd-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO vendors (
      id, business_name, owner_name, phone, email, city,
      id_proof_path, address_proof_path, bank_account_name,
      bank_account_number, bank_ifsc, commission_percent, kyc_status,
      rating, can_manage_pricing, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 5.0, 1, ?)
  `).run(
    id,
    input.businessName.trim(),
    input.ownerName.trim(),
    input.phone.trim(),
    input.email.trim(),
    input.city.trim() || "Bengaluru",
    input.idProofPath || "/demo-kyc-dl.svg",
    input.addressProofPath || "/demo-kyc-id.svg",
    input.bankAccountName || input.ownerName.trim(),
    input.bankAccountNumber || "",
    input.bankIfsc || "",
    settings.globalCommissionPercent,
    nowIso
  );

  return { ok: true, vendor: getVendorById(id)! };
}

export function updateVendorAdmin(
  vendorId: string,
  updates: { kycStatus?: KycStatus; commissionPercent?: number; canManagePricing?: boolean }
): Vendor | null {
  const db = getDb();
  const curr = getVendorById(vendorId);
  if (!curr) return null;

  db.prepare(`
    UPDATE vendors
    SET kyc_status = ?, commission_percent = ?, can_manage_pricing = ?
    WHERE id = ?
  `).run(
    updates.kycStatus ?? curr.kycStatus,
    updates.commissionPercent ?? curr.commissionPercent,
    updates.canManagePricing !== undefined
      ? updates.canManagePricing
        ? 1
        : 0
      : curr.canManagePricing
        ? 1
        : 0,
    vendorId
  );
  return getVendorById(vendorId);
}

// --- Customers / Users ---

export function listCustomers(): Customer[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM customers ORDER BY created_at DESC").all();
  return rows.map(mapCustomer);
}

export function getCustomerById(id: string): Customer | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM customers WHERE id = ?").get(id);
  return row ? mapCustomer(row) : null;
}

export function findOrCreateCustomerByPhone(phone: string, fullName?: string): Customer {
  const db = getDb();
  const normalized = phone.trim();
  const row = db
    .prepare("SELECT * FROM customers WHERE REPLACE(phone, ' ', '') = REPLACE(?, ' ', '')")
    .get(normalized);
  if (row) return mapCustomer(row);

  const id = `cust-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO customers (
      id, full_name, phone, email, city, license_number, govt_id_type,
      license_image_path, govt_id_image_path, kyc_status, is_blocked, created_at
    ) VALUES (?, ?, ?, '', 'Bengaluru', '', 'Aadhaar', '', '', 'pending', 0, ?)
  `).run(id, fullName?.trim() || "New Driver", normalized, nowIso);

  return getCustomerById(id)!;
}

export function updateCustomerProfile(
  customerId: string,
  updates: {
    fullName?: string;
    email?: string;
    city?: string;
    licenseNumber?: string;
    govtIdType?: Customer["govtIdType"];
    licenseImagePath?: string;
    govtIdImagePath?: string;
  }
): Customer | null {
  const db = getDb();
  const curr = getCustomerById(customerId);
  if (!curr) return null;

  const docsUpdated = Boolean(updates.licenseImagePath || updates.govtIdImagePath);

  db.prepare(`
    UPDATE customers
    SET full_name = ?, email = ?, city = ?, license_number = ?, govt_id_type = ?,
        license_image_path = ?, govt_id_image_path = ?,
        kyc_status = ?
    WHERE id = ?
  `).run(
    updates.fullName ?? curr.fullName,
    updates.email ?? curr.email,
    updates.city ?? curr.city,
    (updates.licenseNumber ?? curr.licenseNumber).toUpperCase(),
    updates.govtIdType ?? curr.govtIdType,
    updates.licenseImagePath || curr.licenseImagePath,
    updates.govtIdImagePath || curr.govtIdImagePath,
    docsUpdated && curr.kycStatus === "rejected" ? "pending" : curr.kycStatus,
    customerId
  );

  return getCustomerById(customerId);
}

export function updateCustomerAdmin(
  customerId: string,
  updates: { kycStatus?: KycStatus; isBlocked?: boolean }
): Customer | null {
  const db = getDb();
  const curr = getCustomerById(customerId);
  if (!curr) return null;

  db.prepare("UPDATE customers SET kyc_status = ?, is_blocked = ? WHERE id = ?").run(
    updates.kycStatus ?? curr.kycStatus,
    updates.isBlocked !== undefined ? (updates.isBlocked ? 1 : 0) : curr.isBlocked ? 1 : 0,
    customerId
  );
  return getCustomerById(customerId);
}

// --- Vehicles ---

export function listVehicles(options?: { includeUnapproved?: boolean; vendorId?: string }): Vehicle[] {
  const db = getDb();
  const whereParts: string[] = [];
  const params: Array<string> = [];

  if (!options?.includeUnapproved) {
    whereParts.push("v.approval_status = 'approved'");
    whereParts.push("v.status != 'retired'");
  }
  if (options?.vendorId) {
    whereParts.push("v.vendor_id = ?");
    params.push(options.vendorId);
  }

  const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT v.*, vn.business_name as vendor_name, vn.rating as vendor_rating
       FROM vehicles v
       LEFT JOIN vendors vn ON vn.id = v.vendor_id
       ${whereSql}
       ORDER BY v.id ASC`
    )
    .all(...params);
  return rows.map(mapVehicle);
}

export function getVehicleBySlug(slug: string): Vehicle | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT v.*, vn.business_name as vendor_name, vn.rating as vendor_rating
       FROM vehicles v
       LEFT JOIN vendors vn ON vn.id = v.vendor_id
       WHERE v.slug = ?`
    )
    .get(slug);
  return row ? mapVehicle(row) : null;
}

export function getVehicleById(id: string): Vehicle | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT v.*, vn.business_name as vendor_name, vn.rating as vendor_rating
       FROM vehicles v
       LEFT JOIN vendors vn ON vn.id = v.vendor_id
       WHERE v.id = ?`
    )
    .get(id);
  return row ? mapVehicle(row) : null;
}

export function createVehicleListing(input: {
  vendorId: string;
  city: string;
  brand: string;
  makeModel: string;
  trim: string;
  year: number;
  color: string;
  licensePlate: string;
  category: VehicleCategory;
  transmission: Vehicle["transmission"];
  fuelType: Vehicle["fuelType"];
  seats: number;
  luggageBags?: number;
  hourlyRate: number;
  baseDailyRate: number;
  weekendDailyRate: number;
  outstationDailyRate: number;
  package8hrRate: number;
  kmLimitDaily: number;
  extraKmRate: number;
  securityDeposit: number;
  rcBookPath?: string;
  insurancePath?: string;
  pucPath?: string;
  imageUrl?: string;
  interiorImageUrl?: string;
  tagline?: string;
  highlights?: string[];
  approvalStatus?: ApprovalStatus;
}): { ok: true; vehicle: Vehicle } | { ok: false; error: string } {
  const db = getDb();
  const id = `veh-${crypto.randomUUID().slice(0, 8)}`;
  const slugBase = `${input.makeModel}-${input.licensePlate}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  try {
    db.prepare(`
      INSERT INTO vehicles (
        id, vendor_id, city, brand, slug, make_model, trim, year, color, license_plate,
        category, transmission, fuel_type, seats, luggage_bags, hourly_rate, base_daily_rate,
        weekend_daily_rate, outstation_daily_rate, package_8hr_rate, km_limit_daily, extra_km_rate,
        security_deposit, turnaround_buffer_mins, approval_status, status,
        rc_book_path, insurance_path, puc_path, image_url, interior_image_url, tagline,
        highlights_json, gps_lat, gps_lng, odometer_km, rating, trip_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 120, ?, 'active', ?, ?, ?, ?, ?, ?, ?, 12.9716, 77.6412, 5000, 5.0, 0)
    `).run(
      id,
      input.vendorId,
      input.city || "Bengaluru",
      input.brand,
      slugBase,
      input.makeModel,
      input.trim || "Standard",
      input.year,
      input.color || "Silver",
      input.licensePlate.toUpperCase().trim(),
      input.category,
      input.transmission,
      input.fuelType,
      input.seats,
      input.luggageBags ?? 3,
      input.hourlyRate,
      input.baseDailyRate,
      input.weekendDailyRate,
      input.outstationDailyRate,
      input.package8hrRate,
      input.kmLimitDaily,
      input.extraKmRate,
      input.securityDeposit,
      input.approvalStatus ?? "pending",
      input.rcBookPath || "/demo-kyc-id.svg",
      input.insurancePath || "/demo-kyc-id.svg",
      input.pucPath || "/demo-kyc-id.svg",
      input.imageUrl || "/cars/hyundai-creta.png",
      input.interiorImageUrl || "/cars/interior-preview.svg",
      input.tagline || `${input.year} ${input.makeModel} ready for self-drive.`,
      JSON.stringify(input.highlights ?? ["AC", "FASTag", "GPS Tracked"])
    );
    return { ok: true, vehicle: getVehicleById(id)! };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not add vehicle (duplicate plate?)",
    };
  }
}

export function updateVehicleAdmin(
  vehicleId: string,
  updates: {
    status?: VehicleStatus;
    approvalStatus?: ApprovalStatus;
    makeModel?: string;
    trim?: string;
    city?: string;
    brand?: string;
    category?: VehicleCategory;
    transmission?: Vehicle["transmission"];
    fuelType?: Vehicle["fuelType"];
    seats?: number;
    hourlyRate?: number;
    baseDailyRate?: number;
    weekendDailyRate?: number;
    outstationDailyRate?: number;
    package8hrRate?: number;
    kmLimitDaily?: number;
    extraKmRate?: number;
    securityDeposit?: number;
    turnaroundBufferMins?: number;
    rcBookPath?: string;
    insurancePath?: string;
    pucPath?: string;
    imageUrl?: string;
    interiorImageUrl?: string;
  }
): Vehicle | null {
  const db = getDb();
  const current = getVehicleById(vehicleId);
  if (!current) return null;

  db.prepare(`
    UPDATE vehicles
    SET status = ?, approval_status = ?, make_model = ?, trim = ?, city = ?, brand = ?,
        category = ?, transmission = ?, fuel_type = ?, seats = ?,
        hourly_rate = ?, base_daily_rate = ?, weekend_daily_rate = ?, outstation_daily_rate = ?,
        package_8hr_rate = ?, km_limit_daily = ?, extra_km_rate = ?,
        security_deposit = ?, turnaround_buffer_mins = ?,
        rc_book_path = ?, insurance_path = ?, puc_path = ?,
        image_url = ?, interior_image_url = ?
    WHERE id = ?
  `).run(
    updates.status ?? current.status,
    updates.approvalStatus ?? current.approvalStatus,
    updates.makeModel ?? current.makeModel,
    updates.trim ?? current.trim,
    updates.city ?? current.city,
    updates.brand ?? current.brand,
    updates.category ?? current.category,
    updates.transmission ?? current.transmission,
    updates.fuelType ?? current.fuelType,
    updates.seats ?? current.seats,
    updates.hourlyRate ?? current.hourlyRate,
    updates.baseDailyRate ?? current.baseDailyRate,
    updates.weekendDailyRate ?? current.weekendDailyRate,
    updates.outstationDailyRate ?? current.outstationDailyRate,
    updates.package8hrRate ?? current.package8hrRate,
    updates.kmLimitDaily ?? current.kmLimitDaily,
    updates.extraKmRate ?? current.extraKmRate,
    updates.securityDeposit ?? current.securityDeposit,
    updates.turnaroundBufferMins ?? current.turnaroundBufferMins,
    updates.rcBookPath || current.rcBookPath,
    updates.insurancePath || current.insurancePath,
    updates.pucPath || current.pucPath,
    updates.imageUrl || current.imageUrl,
    updates.interiorImageUrl || current.interiorImageUrl,
    vehicleId
  );

  return getVehicleById(vehicleId);
}

export function deleteOrRetireVehicle(
  vehicleId: string
): { ok: true; mode: "deleted" | "retired" } | { ok: false; error: string } {
  const db = getDb();
  const active = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM bookings
       WHERE vehicle_id = ? AND status IN ('pending_hold', 'pending_approval', 'confirmed', 'active')`
    )
    .get(vehicleId) as { cnt: number };

  if (active && active.cnt > 0) {
    return { ok: false, error: "Cannot remove a vehicle with upcoming or active bookings." };
  }

  const total = db
    .prepare("SELECT COUNT(*) as cnt FROM bookings WHERE vehicle_id = ?")
    .get(vehicleId) as { cnt: number };

  if (total && total.cnt > 0) {
    db.prepare("UPDATE vehicles SET status = 'retired', approval_status = 'rejected' WHERE id = ?").run(
      vehicleId
    );
    return { ok: true, mode: "retired" };
  }

  db.prepare("DELETE FROM blocked_slots WHERE vehicle_id = ?").run(vehicleId);
  db.prepare("DELETE FROM vehicles WHERE id = ?").run(vehicleId);
  return { ok: true, mode: "deleted" };
}

// --- Availability & Bookings ---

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
  if (vehicle.approvalStatus !== "approved") {
    return { available: false, conflictReason: "Vehicle is awaiting Admin approval." };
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
  pickupHubLabel?: string;
  deliveryAddress: string;
  pricingPlan?: PricingPlanType;
  mileagePlan: MileagePlanId;
  protectionTier: ProtectionTierId;
  childSeat: boolean;
  rentalAmount: number;
  depositAmount: number;
  paymentMode?: PaymentMode;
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
    const vehicle = getVehicleById(payload.vehicleId);
    if (!vehicle) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Vehicle not found." };
    }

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
      .prepare("SELECT * FROM customers WHERE REPLACE(phone, ' ', '') = REPLACE(?, ' ', '')")
      .get(normalizedPhone);

    if (existingCust && Boolean(existingCust.is_blocked)) {
      db.exec("ROLLBACK");
      return { ok: false, error: "This user account has been blocked by Admin." };
    }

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
          id, full_name, phone, email, city, license_number, govt_id_type,
          license_image_path, govt_id_image_path, kyc_status, is_blocked, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
      `).run(
        customerId,
        payload.customer.fullName.trim(),
        normalizedPhone,
        payload.customer.email.trim(),
        vehicle.city,
        payload.customer.licenseNumber.trim().toUpperCase(),
        payload.customer.govtIdType,
        payload.customer.licenseImagePath,
        payload.customer.govtIdImagePath,
        payload.source === "admin_manual" ? "verified" : "pending",
        nowIso
      );
    }

    const vendor = getVendorById(vehicle.vendorId);
    const commissionPct = vendor?.commissionPercent ?? getPlatformSettings().globalCommissionPercent;
    const adminCommission = Math.round((payload.rentalAmount * commissionPct) / 100);
    const vendorPayable = payload.rentalAmount - adminCommission;

    const bookingId = `bkg-${crypto.randomUUID().slice(0, 8)}`;
    const randomDigits = Math.floor(2100 + Math.random() * 7899);
    const bookingCode = `OC-${randomDigits}`;
    const status: BookingStatus = payload.initialStatus ?? "pending_approval";
    const paymentStatus = status === "confirmed" ? "captured" : "authorized";

    db.prepare(`
      INSERT INTO bookings (
        id, booking_code, vehicle_id, vendor_id, customer_id, city, pickup_at, return_at,
        pickup_type, pickup_hub_label, delivery_address, pricing_plan, mileage_plan, protection_tier, child_seat,
        rental_amount, deposit_amount, payment_mode, payment_method, payment_status, status,
        source, notes, start_odometer_km, commission_percent, admin_commission_amount,
        vendor_payable_amount, gps_lat, gps_lng, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      bookingId,
      bookingCode,
      vehicle.id,
      vehicle.vendorId,
      customerId,
      vehicle.city,
      payload.pickupAt,
      payload.returnAt,
      payload.pickupType,
      payload.pickupHubLabel || "Indiranagar 100ft Hub",
      payload.deliveryAddress.trim(),
      payload.pricingPlan ?? "daily",
      payload.mileagePlan,
      payload.protectionTier,
      payload.childSeat ? 1 : 0,
      payload.rentalAmount,
      payload.depositAmount,
      payload.paymentMode ?? "online",
      payload.paymentMethod,
      paymentStatus,
      status,
      payload.source,
      (payload.notes ?? "").trim(),
      vehicle.odometerKm,
      commissionPct,
      adminCommission,
      vendorPayable,
      vehicle.gpsLat,
      vehicle.gpsLng,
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
  const vendor = getVendorById(booking.vendorId) ?? listVendors()[0];
  const custRow = db.prepare("SELECT * FROM customers WHERE id = ?").get(booking.customerId);
  if (!vehicle || !custRow) return null;

  const inspRows = db
    .prepare("SELECT * FROM inspections WHERE booking_id = ? ORDER BY created_at ASC")
    .all(booking.id);

  return {
    ...booking,
    vehicle,
    vendor,
    customer: mapCustomer(custRow),
    inspections: inspRows.map(mapInspection),
  };
}

export function getBookingById(bookingId: string): BookingWithDetails | null {
  const db = getDb();
  const row = db.prepare("SELECT booking_code FROM bookings WHERE id = ?").get(bookingId);
  return row ? getBookingByCode(String(row.booking_code)) : null;
}

export function findBookingsByLookup(query: string): BookingWithDetails[] {
  const db = getDb();
  const cleaned = query.trim();
  if (!cleaned) return [];

  const rows = db
    .prepare(`
      SELECT b.booking_code
      FROM bookings b
      JOIN customers c ON c.id = b.customer_id
      WHERE UPPER(b.booking_code) = UPPER(?)
         OR REPLACE(c.phone, ' ', '') LIKE '%' || REPLACE(?, ' ', '') || '%'
         OR LOWER(c.email) = LOWER(?)
      ORDER BY b.created_at DESC
      LIMIT 20
    `)
    .all(cleaned, cleaned, cleaned);

  return rows
    .map((r) => getBookingByCode(String(r.booking_code)))
    .filter((b): b is BookingWithDetails => b !== null);
}

export function listBookingsByCustomer(customerId: string): BookingWithDetails[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT booking_code FROM bookings WHERE customer_id = ? ORDER BY created_at DESC")
    .all(customerId);
  return rows
    .map((r) => getBookingByCode(String(r.booking_code)))
    .filter((b): b is BookingWithDetails => b !== null);
}

export function listAllBookings(vendorId?: string): BookingWithDetails[] {
  const db = getDb();
  const rows = vendorId
    ? db
        .prepare("SELECT booking_code FROM bookings WHERE vendor_id = ? ORDER BY pickup_at DESC")
        .all(vendorId)
    : db.prepare("SELECT booking_code FROM bookings ORDER BY pickup_at DESC").all();
  return rows
    .map((r) => getBookingByCode(String(r.booking_code)))
    .filter((b): b is BookingWithDetails => b !== null);
}

export function cancelBookingByCustomer(
  bookingCode: string
): { ok: true; booking: BookingWithDetails } | { ok: false; error: string } {
  const db = getDb();
  const b = getBookingByCode(bookingCode);
  if (!b) return { ok: false, error: "Booking not found." };
  if (b.status !== "pending_approval" && b.status !== "pending_hold") {
    return {
      ok: false,
      error: "Self-cancellation is only allowed before vendor/admin accepts the booking.",
    };
  }
  db.prepare(
    "UPDATE bookings SET status = 'cancelled', payment_status = 'refunded' WHERE id = ?"
  ).run(b.id);
  return { ok: true, booking: getBookingByCode(bookingCode)! };
}

export function submitTripStartPhotos(
  bookingCode: string,
  photos: TripPhotoSet
): { ok: true; booking: BookingWithDetails } | { ok: false; error: string } {
  const db = getDb();
  const b = getBookingByCode(bookingCode);
  if (!b) return { ok: false, error: "Booking not found." };
  if (b.status !== "confirmed") {
    return { ok: false, error: "Booking must be confirmed before uploading start photos." };
  }
  const payload: TripPhotoSet = { ...photos, uploadedAt: new Date().toISOString() };
  db.prepare("UPDATE bookings SET start_photos_json = ? WHERE id = ?").run(
    JSON.stringify(payload),
    b.id
  );
  return { ok: true, booking: getBookingByCode(bookingCode)! };
}

export function approveTripStart(
  bookingId: string,
  startOdometerKm?: number,
  allowWithoutPhotos = false
): { ok: true; booking: BookingWithDetails } | { ok: false; error: string } {
  const db = getDb();
  const b = getBookingById(bookingId);
  if (!b) return { ok: false, error: "Booking not found." };
  if (!allowWithoutPhotos && b.source === "web" && !b.startPhotos) {
    return {
      ok: false,
      error: "Customer must upload the 4 mandatory start-trip photos before starting the trip.",
    };
  }
  const odo = startOdometerKm ?? (b.startOdometerKm || b.vehicle.odometerKm);
  const nowIso = new Date().toISOString();
  const initialTrail: GpsBreadcrumb[] = [
    {
      lat: b.vehicle.gpsLat,
      lng: b.vehicle.gpsLng,
      timestamp: nowIso,
      speedKmh: 0,
      label: "Handover Start",
    },
    {
      lat: b.vehicle.gpsLat + 0.004,
      lng: b.vehicle.gpsLng + 0.003,
      timestamp: nowIso,
      speedKmh: 34,
      label: "GPS Activated",
    },
  ];
  db.prepare(`
    UPDATE bookings
    SET status = 'active', start_trip_approved = 1, start_odometer_km = ?,
        gps_lat = ?, gps_lng = ?, gps_distance_km = 1.2, gps_history_json = ?
    WHERE id = ?
  `).run(
    odo,
    b.vehicle.gpsLat + 0.004,
    b.vehicle.gpsLng + 0.003,
    JSON.stringify(initialTrail),
    b.id
  );
  return { ok: true, booking: getBookingById(bookingId)! };
}

export function extendActiveBooking(
  bookingCode: string,
  extraHours: number
): { ok: true; booking: BookingWithDetails } | { ok: false; error: string } {
  const db = getDb();
  const b = getBookingByCode(bookingCode);
  if (!b) return { ok: false, error: "Booking not found." };
  if (b.status !== "active" && b.status !== "confirmed") {
    return { ok: false, error: "Only confirmed or active trips can be extended." };
  }
  if (extraHours < 1 || extraHours > 168) {
    return { ok: false, error: "Extension must be between 1 and 168 hours." };
  }

  const newReturn = new Date(new Date(b.returnAt).getTime() + extraHours * 3600 * 1000).toISOString();
  const check = checkVehicleAvailability(b.vehicleId, b.pickupAt, newReturn, b.id);
  if (!check.available) {
    return { ok: false, error: check.conflictReason || "Vehicle is booked immediately after." };
  }

  const extraCost =
    extraHours >= 24
      ? Math.ceil(extraHours / 24) * b.vehicle.baseDailyRate
      : extraHours * b.vehicle.hourlyRate;
  const newRental = b.rentalAmount + extraCost;
  const newComm = Math.round((newRental * b.commissionPercent) / 100);
  const newPayable = newRental - newComm;

  db.prepare(`
    UPDATE bookings
    SET return_at = ?, extended_hours = extended_hours + ?, extension_charge = extension_charge + ?,
        rental_amount = ?, admin_commission_amount = ?, vendor_payable_amount = ?,
        due_amount = due_amount + ?, due_paid = 0
    WHERE id = ?
  `).run(
    newReturn,
    extraHours,
    extraCost,
    newRental,
    newComm,
    newPayable,
    extraCost,
    b.id
  );

  return { ok: true, booking: getBookingByCode(bookingCode)! };
}

export function submitTripEndPhotos(
  bookingCode: string,
  photos: TripPhotoSet
): { ok: true; booking: BookingWithDetails } | { ok: false; error: string } {
  const db = getDb();
  const b = getBookingByCode(bookingCode);
  if (!b) return { ok: false, error: "Booking not found." };
  if (b.status !== "active") {
    return { ok: false, error: "Trip must be active to submit end-trip photos." };
  }
  const payload: TripPhotoSet = { ...photos, uploadedAt: new Date().toISOString() };
  db.prepare("UPDATE bookings SET end_photos_json = ? WHERE id = ?").run(
    JSON.stringify(payload),
    b.id
  );
  return { ok: true, booking: getBookingByCode(bookingCode)! };
}

export function completeTripEndSettlement(input: {
  bookingId: string;
  endOdometerKm: number;
  actualReturnAt?: string;
  startFuelPercent?: number;
  endFuelPercent?: number;
  damageCharge?: number;
  finesCharge?: number;
  notes?: string;
}): { ok: true; booking: BookingWithDetails } | { ok: false; error: string } {
  const db = getDb();
  const b = getBookingById(input.bookingId);
  if (!b) return { ok: false, error: "Booking not found." };

  const settings = getPlatformSettings();
  const startOdo = b.startOdometerKm || b.vehicle.odometerKm;
  const days = Math.max(
    1,
    Math.ceil(
      (new Date(b.returnAt).getTime() - new Date(b.pickupAt).getTime()) / (1000 * 60 * 60 * 24)
    )
  );
  const perDayKm =
    b.mileagePlan === "extended_400" ? 400 : b.vehicle.kmLimitDaily || 250;
  const kmAllowanceTotal = days * perDayKm;

  const calc = calculateEndTripCharges({
    startOdometerKm: startOdo,
    endOdometerKm: input.endOdometerKm,
    kmAllowanceTotal,
    extraKmRate: b.vehicle.extraKmRate || settings.defaultExtraKmRate,
    scheduledReturnAt: b.returnAt,
    actualReturnAt: input.actualReturnAt || new Date().toISOString(),
    lateFeePerHour: settings.defaultLateFeePerHour,
    mileagePlan: b.mileagePlan,
    startFuelPercent: input.startFuelPercent ?? 100,
    endFuelPercent: input.endFuelPercent ?? 100,
    fuelDiffRatePerPercent: settings.fuelDiffRatePerPercent,
  });

  const damage = Math.max(0, input.damageCharge ?? 0);
  const fines = Math.max(0, input.finesCharge ?? 0);
  const newExtrasTotal =
    calc.extraKmCharge + calc.lateFeeCharge + calc.fuelDiffCharge + damage + fines;
  const updatedDue = b.dueAmount + newExtrasTotal;
  const totalRevenue = b.rentalAmount + newExtrasTotal;
  const newComm = Math.round((totalRevenue * b.commissionPercent) / 100);
  const newPayable = totalRevenue - newComm;

  const endTrail: GpsBreadcrumb[] = [
    ...b.gpsHistory,
    {
      lat: b.vehicle.gpsLat,
      lng: b.vehicle.gpsLng,
      timestamp: new Date().toISOString(),
      speedKmh: 0,
      label: "Trip Returned",
    },
  ];

  db.prepare(`
    UPDATE bookings
    SET status = 'completed', end_odometer_km = ?, gps_distance_km = ?,
        extra_km_charge = ?, late_fee_charge = ?, damage_charge = ?,
        fines_charge = ?, fuel_diff_charge = ?,
        due_amount = ?, due_paid = CASE WHEN ? = 0 THEN 1 ELSE 0 END,
        admin_commission_amount = ?, vendor_payable_amount = ?,
        gps_history_json = ?,
        notes = CASE WHEN ? != '' THEN ? ELSE notes END
    WHERE id = ?
  `).run(
    input.endOdometerKm,
    calc.distanceDrivenKm,
    calc.extraKmCharge,
    calc.lateFeeCharge,
    damage,
    fines,
    calc.fuelDiffCharge,
    updatedDue,
    updatedDue,
    newComm,
    newPayable,
    JSON.stringify(endTrail),
    input.notes ?? "",
    input.notes ?? "",
    b.id
  );

  db.prepare("UPDATE vehicles SET trip_count = trip_count + 1, odometer_km = ? WHERE id = ?").run(
    Math.max(b.vehicle.odometerKm, input.endOdometerKm),
    b.vehicleId
  );

  return { ok: true, booking: getBookingById(input.bookingId)! };
}

export function adjustBookingExtraCharges(input: {
  bookingId: string;
  extraKmCharge: number;
  lateFeeCharge: number;
  damageCharge: number;
  finesCharge: number;
  fuelDiffCharge: number;
}): BookingWithDetails | null {
  const db = getDb();
  const b = getBookingById(input.bookingId);
  if (!b) return null;

  const extrasTotal =
    Math.max(0, input.extraKmCharge) +
    Math.max(0, input.lateFeeCharge) +
    Math.max(0, input.damageCharge) +
    Math.max(0, input.finesCharge) +
    Math.max(0, input.fuelDiffCharge);

  const due = b.extensionCharge + extrasTotal;
  const totalRevenue = b.rentalAmount + extrasTotal;
  const newComm = Math.round((totalRevenue * b.commissionPercent) / 100);
  const newPayable = totalRevenue - newComm;

  db.prepare(`
    UPDATE bookings
    SET extra_km_charge = ?, late_fee_charge = ?, damage_charge = ?,
        fines_charge = ?, fuel_diff_charge = ?,
        due_amount = ?, due_paid = CASE WHEN ? = 0 THEN 1 ELSE 0 END,
        admin_commission_amount = ?, vendor_payable_amount = ?
    WHERE id = ?
  `).run(
    input.extraKmCharge,
    input.lateFeeCharge,
    input.damageCharge,
    input.finesCharge,
    input.fuelDiffCharge,
    due,
    due,
    newComm,
    newPayable,
    b.id
  );

  return getBookingById(b.id);
}

export function markCodCollected(bookingId: string): BookingWithDetails | null {
  const db = getDb();
  db.prepare("UPDATE bookings SET cod_collected = 1, payment_status = 'captured' WHERE id = ?").run(
    bookingId
  );
  return getBookingById(bookingId);
}

export function payBookingDue(bookingCode: string): BookingWithDetails | null {
  const db = getDb();
  const b = getBookingByCode(bookingCode);
  if (!b) return null;
  db.prepare("UPDATE bookings SET due_paid = 1, payment_status = 'captured' WHERE id = ?").run(b.id);
  return getBookingByCode(bookingCode);
}

export function settleVendorBooking(bookingId: string): BookingWithDetails | null {
  const db = getDb();
  const b = getBookingById(bookingId);
  if (!b) return null;
  db.prepare("UPDATE bookings SET settlement_status = 'settled' WHERE id = ?").run(b.id);
  return getBookingById(bookingId);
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
    return approveTripStart(bookingId).ok ? getBookingByCode(booking.bookingCode) : null;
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
