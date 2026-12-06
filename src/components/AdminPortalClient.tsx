"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarRange,
  Check,
  ChevronDown,
  ClipboardCheck,
  Lock,
  LogOut,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  Wrench,
  X,
} from "lucide-react";
import { formatInr } from "@/lib/brand";
import type { BlockedSlot, BookingWithDetails, Vehicle, VehicleStatus } from "@/lib/types";

interface AdminOverview {
  vehicles: Vehicle[];
  bookings: BookingWithDetails[];
  blockedSlots: BlockedSlot[];
}

export function AdminPortalClient({ initialAuthed }: { initialAuthed: boolean }) {
  const [authed, setAuthed] = useState(initialAuthed);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"queue" | "manual" | "blocks" | "fleet">("queue");
  const [mobileGanttOpen, setMobileGanttOpen] = useState(false);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const defaultDatePair = useMemo(() => {
    const d1 = new Date();
    d1.setDate(d1.getDate() + 4);
    d1.setHours(10, 0, 0, 0);
    const d2 = new Date(d1);
    d2.setDate(d2.getDate() + 1);
    const fmt = (d: Date) => {
      const p = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(
        d.getHours()
      )}:00`;
    };
    return { start: fmt(d1), end: fmt(d2) };
  }, []);

  // Manual booking form
  const [manVehicleId, setManVehicleId] = useState("veh-1");
  const [manPickup, setManPickup] = useState(defaultDatePair.start);
  const [manReturn, setManReturn] = useState(defaultDatePair.end);
  const [manName, setManName] = useState("");
  const [manPhone, setManPhone] = useState("");
  const [manDl, setManDl] = useState("");
  const [manNotes, setManNotes] = useState("");

  // Block slot form
  const [blkVehicleId, setBlkVehicleId] = useState("veh-3");
  const [blkStart, setBlkStart] = useState(defaultDatePair.start);
  const [blkEnd, setBlkEnd] = useState(defaultDatePair.end);
  const [blkReason, setBlkReason] = useState<"maintenance" | "cleaning" | "owner_use">(
    "maintenance"
  );
  const [blkNotes, setBlkNotes] = useState("");

  // Inspection inline state
  const [inspectBookingId, setInspectBookingId] = useState<string | null>(null);
  const [inspStage, setInspStage] = useState<"pickup" | "return">("pickup");
  const [inspOdo, setInspOdo] = useState("");
  const [inspFuel, setInspFuel] = useState("100");
  const [inspNotes, setInspNotes] = useState("");

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview");
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      const json = (await res.json()) as AdminOverview;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    let active = true;
    fetch("/api/admin/overview")
      .then(async (res) => {
        if (res.status === 401) {
          if (active) setAuthed(false);
          return;
        }
        const json = (await res.json()) as AdminOverview;
        if (active) setData(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authed]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setAuthError(json.error || "Invalid username or password.");
      return;
    }
    setAuthed(true);
    setPassword("");
  }

  function fillDemoCredentials() {
    setUsername("admin");
    setPassword("kora1234");
    setAuthError("");
  }

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthed(false);
    setData(null);
  }

  async function handleBookingAction(
    bookingId: string,
    action: "approve" | "reject" | "pickup" | "complete" | "cancel"
  ) {
    setBanner(null);
    const res = await fetch(`/api/admin/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) {
      setBanner({ type: "err", text: "Failed to update booking status." });
      return;
    }
    setBanner({ type: "ok", text: `Booking updated (${action}).` });
    fetchOverview();
  }

  async function handleSaveInspection(e: React.FormEvent) {
    e.preventDefault();
    if (!inspectBookingId) return;
    const res = await fetch(`/api/admin/bookings/${inspectBookingId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stage: inspStage,
        odometerKm: Number(inspOdo),
        fuelPercent: Number(inspFuel),
        damageNotes: inspNotes,
      }),
    });
    if (res.ok) {
      setBanner({ type: "ok", text: `${inspStage.toUpperCase()} inspection logged.` });
      setInspectBookingId(null);
      setInspOdo("");
      setInspNotes("");
      fetchOverview();
    } else {
      setBanner({ type: "err", text: "Could not save inspection." });
    }
  }

  async function handleCreateManualBooking(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    const res = await fetch("/api/admin/overview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleId: manVehicleId,
        pickupAt: new Date(manPickup).toISOString(),
        returnAt: new Date(manReturn).toISOString(),
        fullName: manName,
        phone: manPhone,
        licenseNumber: manDl,
        notes: manNotes,
      }),
    });
    const json = (await res.json()) as { error?: string; booking?: { bookingCode: string } };
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Could not log manual booking." });
      return;
    }
    setBanner({
      type: "ok",
      text: `Logged booking ${json.booking?.bookingCode}. Public calendar updated.`,
    });
    setManName("");
    setManPhone("");
    setManDl("");
    setManNotes("");
    fetchOverview();
  }

  async function handleCreateBlock(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    const res = await fetch("/api/admin/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleId: blkVehicleId,
        startAt: new Date(blkStart).toISOString(),
        endAt: new Date(blkEnd).toISOString(),
        reason: blkReason,
        notes: blkNotes,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Could not create maintenance block." });
      return;
    }
    setBanner({ type: "ok", text: "Vehicle slot blocked successfully." });
    setBlkNotes("");
    fetchOverview();
  }

  async function handleDeleteBlock(id: string) {
    await fetch(`/api/admin/blocks?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    fetchOverview();
  }

  async function handleUpdateVehicle(
    vehicleId: string,
    updates: { status?: VehicleStatus; baseDailyRate?: number; weekendDailyRate?: number }
  ) {
    const res = await fetch(`/api/admin/vehicles/${vehicleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (res.ok) {
      setBanner({ type: "ok", text: "Vehicle updated." });
      fetchOverview();
    }
  }

  const ganttDays = useMemo(() => {
    const arr: Array<{ date: Date; label: string; dayStart: number; dayEnd: number }> = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    for (let i = 0; i < 14; i++) {
      const d = new Date(base);
      d.setDate(d.getDate() + i);
      const dayStart = d.getTime();
      arr.push({
        date: d,
        label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        dayStart,
        dayEnd: dayStart + 24 * 60 * 60 * 1000,
      });
    }
    return arr;
  }, []);

  if (!authed) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <div className="rounded-3xl border border-[#e7e5e0] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0f4c3a]/10 text-[#0f4c3a]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-[#141414] sm:text-2xl">
            Owner Operations Login
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
            Sign in to approve Driving License KYC, manage the 10-car timeline, and log WhatsApp
            bookings.
          </p>

          <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700">Username</label>
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">Password</label>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                required
              />
            </div>

            {authError && <p className="text-xs font-medium text-rose-600">{authError}</p>}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#0f4c3a] py-3 text-sm font-semibold text-white hover:bg-[#0a382b]"
            >
              Sign In to Owner Portal
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between gap-2 rounded-xl bg-[#faf9f6] p-3 text-xs text-stone-600">
            <div>
              Demo: <span className="font-mono font-bold text-[#141414]">admin</span> /{" "}
              <span className="font-mono font-bold text-[#141414]">kora1234</span>
            </div>
            <button
              type="button"
              onClick={fillDemoCredentials}
              className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f4c3a] hover:border-[#0f4c3a]"
            >
              Auto-fill
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pendingApprovals =
    data?.bookings.filter((b) => b.status === "pending_approval") ?? [];
  const activeTrips = data?.bookings.filter((b) => b.status === "active") ?? [];
  const confirmedRevenue =
    data?.bookings
      .filter((b) => b.status === "confirmed" || b.status === "active" || b.status === "completed")
      .reduce((acc, b) => acc + b.rentalAmount, 0) ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141414] sm:text-3xl">
            Owner Operations Portal
          </h1>
          <p className="mt-0.5 text-xs text-stone-600 sm:mt-1 sm:text-sm">
            10-car timeline, KYC approvals, manual bookings &amp; inspections.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e5e0] bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:border-stone-400"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e5e0] bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`mt-4 flex items-center justify-between rounded-2xl px-4 py-3 text-xs font-semibold ${
            banner.type === "ok"
              ? "border border-emerald-200 bg-emerald-50 text-[#0f4c3a]"
              : "border border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Compact 2x2 KPI Grid on mobile, 4-col on desktop */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5 sm:p-5">
          <div className="text-[11px] font-medium text-stone-500 sm:text-xs">Active Fleet</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414] sm:text-2xl">
            {data?.vehicles.filter((v) => v.status === "active").length ?? 0} /{" "}
            {data?.vehicles.length ?? 10}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 sm:p-5">
          <div className="text-[11px] font-medium text-amber-800 sm:text-xs">Pending KYC</div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-900 sm:text-2xl">
            {pendingApprovals.length}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5 sm:p-5">
          <div className="text-[11px] font-medium text-stone-500 sm:text-xs">On Road Now</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#0f4c3a] sm:text-2xl">
            {activeTrips.length}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5 sm:p-5">
          <div className="text-[11px] font-medium text-stone-500 sm:text-xs">Revenue</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414] sm:text-2xl">
            {formatInr(confirmedRevenue)}
          </div>
        </div>
      </div>

      {/* Collapsible Master Timeline on Mobile, Always Open on md+ */}
      {data && (
        <div className="mt-5 rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:mt-8 sm:p-5">
          <button
            type="button"
            onClick={() => setMobileGanttOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 md:hidden"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-[#141414]">
              <CalendarRange className="h-4 w-4 text-[#0f4c3a]" />
              10-Car Master Calendar (14d)
            </span>
            <ChevronDown
              className={`h-4 w-4 text-stone-500 transition-transform ${
                mobileGanttOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <div className={`${mobileGanttOpen ? "mt-4 block" : "hidden"} md:block`}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 sm:pb-4">
              <div className="hidden items-center gap-2 md:flex">
                <CalendarRange className="h-4 w-4 text-[#0f4c3a]" />
                <h2 className="text-base font-semibold text-[#141414]">
                  10-Car Master Availability Timeline (Next 14 Days)
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-stone-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Pending
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#0f4c3a]" /> Confirmed
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" /> Active
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Blocked
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-[#e7e5e0] bg-[#faf9f6]">
                    <th className="w-48 px-3 py-2 font-semibold text-stone-600">Vehicle</th>
                    {ganttDays.map((d) => (
                      <th
                        key={d.dayStart}
                        className="px-1 py-2 text-center font-mono text-[10px] font-semibold text-stone-500"
                      >
                        {d.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e7e5e0]">
                  {data.vehicles.map((veh) => (
                    <tr key={veh.id} className="hover:bg-[#faf9f6]/60">
                      <td className="px-3 py-2">
                        <div className="font-semibold text-[#141414]">{veh.makeModel}</div>
                        <div className="font-mono text-[10px] text-stone-500">
                          {veh.licensePlate}
                        </div>
                      </td>
                      {ganttDays.map((day) => {
                        const booking = data.bookings.find(
                          (b) =>
                            b.vehicleId === veh.id &&
                            b.status !== "cancelled" &&
                            b.status !== "completed" &&
                            new Date(b.pickupAt).getTime() < day.dayEnd &&
                            new Date(b.returnAt).getTime() > day.dayStart
                        );
                        const block = data.blockedSlots.find(
                          (blk) =>
                            blk.vehicleId === veh.id &&
                            new Date(blk.startAt).getTime() < day.dayEnd &&
                            new Date(blk.endAt).getTime() > day.dayStart
                        );

                        let cellClass = "bg-emerald-50/40";
                        let cellLabel = "";
                        if (booking) {
                          cellLabel = booking.bookingCode.replace("KD-", "");
                          cellClass =
                            booking.status === "pending_approval"
                              ? "bg-amber-400 text-amber-950 font-bold"
                              : booking.status === "active"
                                ? "bg-blue-600 text-white font-bold"
                                : "bg-[#0f4c3a] text-white font-bold";
                        } else if (block) {
                          cellLabel = "BLK";
                          cellClass = "bg-rose-500 text-white font-bold";
                        } else if (veh.status === "maintenance") {
                          cellLabel = "SVC";
                          cellClass = "bg-stone-300 text-stone-700";
                        }

                        return (
                          <td key={day.dayStart} className="p-1">
                            <div
                              title={
                                booking
                                  ? `${booking.bookingCode}: ${booking.customer.fullName} (${booking.status})`
                                  : block
                                    ? `${block.reason}: ${block.notes}`
                                    : "Available"
                              }
                              className={`flex h-7 items-center justify-center rounded-md font-mono text-[10px] ${cellClass}`}
                            >
                              {cellLabel}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Operations Tabs — Clean Single-Row Horizontal Scroll on Mobile */}
      <div className="no-scrollbar -mx-4 mt-6 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mt-8 sm:flex-wrap sm:px-0">
        {(
          [
            { id: "queue", label: `KYC & Trips (${data?.bookings.length ?? 0})` },
            { id: "manual", label: "+ Walk-in / WhatsApp" },
            { id: "blocks", label: "Maintenance Blocks" },
            { id: "fleet", label: "Fleet & Rates" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? "bg-[#141414] text-white"
                : "border border-[#e7e5e0] bg-white text-stone-600 hover:border-stone-400"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Bookings & KYC Approval Queue */}
      {tab === "queue" && data && (
        <div className="mt-4 space-y-4 sm:mt-5">
          {data.bookings.map((b) => (
            <div
              key={b.id}
              className="rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#141414]">
                      {b.bookingCode}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                        b.status === "pending_approval"
                          ? "bg-amber-100 text-amber-900"
                          : b.status === "confirmed"
                            ? "bg-emerald-100 text-[#0f4c3a]"
                            : b.status === "active"
                              ? "bg-blue-100 text-blue-900"
                              : b.status === "cancelled"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-stone-200 text-stone-700"
                      }`}
                    >
                      {b.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#141414] sm:text-base">
                    {b.vehicle.makeModel}{" "}
                    <span className="font-mono text-xs font-normal text-stone-500">
                      ({b.vehicle.licensePlate})
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-stone-600">
                    {new Date(b.pickupAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}{" "}
                    →{" "}
                    {new Date(b.returnAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <div className="font-mono text-base font-bold text-[#141414]">
                    {formatInr(b.rentalAmount)}
                  </div>
                  <div className="text-[11px] text-stone-500">
                    Deposit {formatInr(b.depositAmount)} ({b.paymentMethod})
                  </div>
                </div>
              </div>

              {/* Customer & KYC Details */}
              <div className="mt-3.5 grid gap-2.5 rounded-2xl bg-[#faf9f6] p-3.5 text-xs sm:grid-cols-3">
                <div>
                  <div className="font-semibold text-[#141414]">{b.customer.fullName}</div>
                  <div className="text-stone-600">{b.customer.phone}</div>
                </div>
                <div>
                  <div className="font-mono font-semibold text-[#141414]">
                    {b.customer.licenseNumber}
                  </div>
                  <div className="text-stone-600">
                    KYC: {b.customer.kycStatus.toUpperCase()} ({b.customer.govtIdType})
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {b.customer.licenseImagePath && (
                    <a
                      href={b.customer.licenseImagePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-1.5 font-semibold text-[#0f4c3a] hover:underline"
                    >
                      DL Photo
                    </a>
                  )}
                  {b.customer.govtIdImagePath && (
                    <a
                      href={b.customer.govtIdImagePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-1.5 font-semibold text-[#0f4c3a] hover:underline"
                    >
                      {b.customer.govtIdType}
                    </a>
                  )}
                </div>
              </div>

              {b.inspections.length > 0 && (
                <div className="mt-3 space-y-1.5 text-xs">
                  {b.inspections.map((insp) => (
                    <div
                      key={insp.id}
                      className="rounded-xl border border-[#e7e5e0] px-3 py-2 text-stone-700"
                    >
                      <strong className="uppercase text-[#0f4c3a]">{insp.stage}:</strong>{" "}
                      <span className="font-mono">{insp.odometerKm} km</span> • Fuel{" "}
                      <span className="font-mono">{insp.fuelPercent}%</span> — {insp.damageNotes}
                    </div>
                  ))}
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {b.status === "pending_approval" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleBookingAction(b.id, "approve")}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#0f4c3a] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#0a382b] sm:flex-none"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve KYC
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBookingAction(b.id, "reject")}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:flex-none"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </>
                )}

                {b.status === "confirmed" && (
                  <button
                    type="button"
                    onClick={() => handleBookingAction(b.id, "pickup")}
                    className="rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Mark Handed Over
                  </button>
                )}

                {b.status === "active" && (
                  <button
                    type="button"
                    onClick={() => handleBookingAction(b.id, "complete")}
                    className="rounded-xl bg-[#141414] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-stone-800"
                  >
                    Mark Returned
                  </button>
                )}

                {(b.status === "confirmed" || b.status === "active") && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectBookingId(inspectBookingId === b.id ? null : b.id);
                      setInspStage(b.status === "confirmed" ? "pickup" : "return");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e5e0] bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700 hover:border-stone-400"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5 text-[#0f4c3a]" />
                    Inspection
                  </button>
                )}
              </div>

              {inspectBookingId === b.id && (
                <form
                  onSubmit={handleSaveInspection}
                  className="mt-4 grid gap-3 rounded-2xl border border-[#0f4c3a]/30 bg-[#0f4c3a]/5 p-4 text-xs sm:grid-cols-4"
                >
                  <div>
                    <label className="font-semibold text-stone-700">Stage</label>
                    <select
                      value={inspStage}
                      onChange={(e) => setInspStage(e.target.value as "pickup" | "return")}
                      className="mt-1 w-full rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                    >
                      <option value="pickup">Pickup</option>
                      <option value="return">Return</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-stone-700">Odometer (km)</label>
                    <input
                      type="number"
                      value={inspOdo}
                      onChange={(e) => setInspOdo(e.target.value)}
                      placeholder="14520"
                      className="mt-1 w-full rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-stone-700">Fuel %</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={inspFuel}
                      onChange={(e) => setInspFuel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-stone-700">Notes</label>
                    <input
                      type="text"
                      value={inspNotes}
                      onChange={(e) => setInspNotes(e.target.value)}
                      placeholder="Zero scratches"
                      className="mt-1 w-full rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                    />
                  </div>
                  <div className="flex justify-end gap-2 sm:col-span-4">
                    <button
                      type="button"
                      onClick={() => setInspectBookingId(null)}
                      className="rounded-lg px-3 py-1.5 text-stone-600"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#0f4c3a] px-4 py-1.5 font-semibold text-white"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Manual WhatsApp / Walk-in Booking */}
      {tab === "manual" && data && (
        <form
          onSubmit={handleCreateManualBooking}
          className="mt-4 max-w-2xl rounded-3xl border border-[#e7e5e0] bg-white p-5 sm:mt-5 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <PlusCircle className="h-4 w-4 text-[#0f4c3a]" />
            <h2 className="text-base font-semibold text-[#141414]">
              Log Walk-in or WhatsApp Booking
            </h2>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Blocks dates on the public website immediately.
          </p>

          <div className="mt-4 grid gap-3.5 sm:mt-5 sm:grid-cols-2 sm:gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700">Vehicle</label>
              <select
                value={manVehicleId}
                onChange={(e) => setManVehicleId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm"
              >
                {data.vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.makeModel} ({v.licensePlate}) — {formatInr(v.baseDailyRate)}/d
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">Pickup</label>
              <input
                type="datetime-local"
                value={manPickup}
                onChange={(e) => setManPickup(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">Return</label>
              <input
                type="datetime-local"
                value={manReturn}
                onChange={(e) => setManReturn(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">Customer Name</label>
              <input
                type="text"
                value={manName}
                onChange={(e) => setManName(e.target.value)}
                placeholder="Karthik Rao"
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">Mobile Number</label>
              <input
                type="tel"
                value={manPhone}
                onChange={(e) => setManPhone(e.target.value)}
                placeholder="+91 98450 XXXXX"
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">DL Number</label>
              <input
                type="text"
                value={manDl}
                onChange={(e) => setManDl(e.target.value)}
                placeholder="KA03 20200012345"
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">Notes</label>
              <input
                type="text"
                value={manNotes}
                onChange={(e) => setManNotes(e.target.value)}
                placeholder="Advance via GPay"
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="mt-5 w-full rounded-xl bg-[#0f4c3a] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0a382b] sm:w-auto"
          >
            Confirm &amp; Block Calendar
          </button>
        </form>
      )}

      {/* Tab 3: Maintenance / Owner Blocks */}
      {tab === "blocks" && data && (
        <div className="mt-4 grid gap-5 sm:mt-5 lg:grid-cols-2 lg:gap-6">
          <form
            onSubmit={handleCreateBlock}
            className="rounded-3xl border border-[#e7e5e0] bg-white p-5 sm:p-6"
          >
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-[#0f4c3a]" />
              <h2 className="text-base font-semibold text-[#141414]">
                Block Dates for Servicing / Owner Use
              </h2>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700">Vehicle</label>
                <select
                  value={blkVehicleId}
                  onChange={(e) => setBlkVehicleId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
                >
                  {data.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.makeModel} ({v.licensePlate})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Start</label>
                  <input
                    type="datetime-local"
                    value={blkStart}
                    onChange={(e) => setBlkStart(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">End</label>
                  <input
                    type="datetime-local"
                    value={blkEnd}
                    onChange={(e) => setBlkEnd(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">Reason</label>
                <select
                  value={blkReason}
                  onChange={(e) =>
                    setBlkReason(e.target.value as "maintenance" | "cleaning" | "owner_use")
                  }
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
                >
                  <option value="maintenance">Scheduled Servicing / Repairs</option>
                  <option value="cleaning">Deep Detailing</option>
                  <option value="owner_use">Owner Personal Use</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">Notes</label>
                <input
                  type="text"
                  value={blkNotes}
                  onChange={(e) => setBlkNotes(e.target.value)}
                  placeholder="Tyre alignment & brake pad check"
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="mt-4 w-full rounded-xl bg-[#141414] px-5 py-2.5 text-xs font-semibold text-white hover:bg-stone-800 sm:w-auto"
            >
              Add Block
            </button>
          </form>

          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5 sm:p-6">
            <h3 className="text-base font-semibold text-[#141414]">Active Blocked Windows</h3>
            <div className="mt-4 space-y-2.5">
              {data.blockedSlots.length === 0 ? (
                <p className="text-xs text-stone-500">No blocked windows currently scheduled.</p>
              ) : (
                data.blockedSlots.map((blk) => {
                  const veh = data.vehicles.find((v) => v.id === blk.vehicleId);
                  return (
                    <div
                      key={blk.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[#faf9f6] p-3.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#141414]">
                          {veh?.makeModel} •{" "}
                          <span className="uppercase text-rose-700">{blk.reason}</span>
                        </div>
                        <div className="mt-0.5 text-stone-500">
                          {new Date(blk.startAt).toLocaleDateString("en-IN")} →{" "}
                          {new Date(blk.endAt).toLocaleDateString("en-IN")}
                        </div>
                        {blk.notes && <div className="mt-0.5 text-stone-600">{blk.notes}</div>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteBlock(blk.id)}
                        className="shrink-0 rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-1 font-semibold text-stone-600 hover:text-rose-700"
                      >
                        Unblock
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: 10-Car Fleet & Rate Editor (Card layout on mobile, Table on md+) */}
      {tab === "fleet" && data && (
        <div className="mt-4 sm:mt-5">
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {data.vehicles.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#e7e5e0] bg-white p-4 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#141414]">{v.makeModel}</div>
                  <div className="font-mono text-[11px] text-stone-500">{v.licensePlate}</div>
                  <div className="mt-1 font-mono text-stone-700">
                    {formatInr(v.baseDailyRate)} / {formatInr(v.weekendDailyRate)} wknd
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateVehicle(v.id, {
                      status: v.status === "active" ? "maintenance" : "active",
                    })
                  }
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                    v.status === "active"
                      ? "bg-emerald-100 text-[#0f4c3a]"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {v.status === "active" ? "Active" : "Maintenance"}
                </button>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-3xl border border-[#e7e5e0] bg-white p-5 md:block">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#e7e5e0] text-stone-500">
                  <th className="py-2.5 font-semibold">Car</th>
                  <th className="py-2.5 font-semibold">Plate</th>
                  <th className="py-2.5 font-semibold">Weekday Rate</th>
                  <th className="py-2.5 font-semibold">Weekend Rate</th>
                  <th className="py-2.5 font-semibold">Deposit</th>
                  <th className="py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e7e5e0]">
                {data.vehicles.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 font-semibold text-[#141414]">
                      {v.makeModel}{" "}
                      <span className="font-normal text-stone-500">({v.trim})</span>
                    </td>
                    <td className="py-3 font-mono text-stone-600">{v.licensePlate}</td>
                    <td className="py-3 font-mono font-semibold">{formatInr(v.baseDailyRate)}</td>
                    <td className="py-3 font-mono font-semibold">
                      {formatInr(v.weekendDailyRate)}
                    </td>
                    <td className="py-3 font-mono">{formatInr(v.securityDeposit)}</td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateVehicle(v.id, {
                            status: v.status === "active" ? "maintenance" : "active",
                          })
                        }
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                          v.status === "active"
                            ? "bg-emerald-100 text-[#0f4c3a]"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {v.status === "active"
                          ? "Active (Tap to Pause)"
                          : "In Maintenance (Tap to Activate)"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
