"use client";

import type { TripPhotoSet } from "@/lib/types";

export function TripPhotoGrid({
  photos,
  title,
}: {
  photos: TripPhotoSet;
  title: string;
}) {
  const items = [
    { label: "Exterior Front", src: photos.front },
    { label: "Exterior Rear", src: photos.rear },
    { label: "Dashboard KM", src: photos.dashboardKm },
    { label: "Fuel Level", src: photos.fuelLevel },
  ];

  return (
    <div className="mt-3 rounded-2xl border border-[#e7e5e0] bg-[#faf9f6] p-3">
      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[#141414]">
        <span>{title}</span>
        {photos.uploadedAt && (
          <span className="font-mono text-[10px] font-normal text-stone-500">
            {new Date(photos.uploadedAt).toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              hour: "numeric",
              minute: "2-digit",
            })}
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map((item) => (
          <a
            key={item.label}
            href={item.src}
            target="_blank"
            rel="noopener noreferrer"
            className="group overflow-hidden rounded-xl border border-[#e7e5e0] bg-white"
          >
            <img
              src={item.src}
              alt={item.label}
              className="aspect-[16/10] w-full bg-[#f4f2ee] object-cover transition-transform group-hover:scale-105"
            />
            <div className="px-2 py-1 text-center text-[10px] font-medium text-stone-700">
              {item.label}
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
