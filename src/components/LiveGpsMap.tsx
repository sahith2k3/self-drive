"use client";

import type { GpsBreadcrumb } from "@/lib/types";

interface MapPinItem {
  id: string;
  label: string;
  plate: string;
  lat: number;
  lng: number;
  active: boolean;
}

export function LiveGpsMap({
  pins = [],
  trail = [],
  title = "Live GPS Telemetry Map",
}: {
  pins?: MapPinItem[];
  trail?: GpsBreadcrumb[];
  title?: string;
}) {
  // Normalize Bengaluru bounds (~12.90..13.02 lat, ~77.57..77.72 lng) into 600x260 SVG canvas
  const project = (lat: number, lng: number) => {
    const x = Math.max(30, Math.min(570, ((lng - 77.57) / 0.15) * 540 + 30));
    const y = Math.max(25, Math.min(235, 235 - ((lat - 12.90) / 0.12) * 210));
    return { x, y };
  };

  const trailPoints = trail.map((pt) => ({ ...pt, ...project(pt.lat, pt.lng) }));
  const polyPoints = trailPoints.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="rounded-2xl border border-[#e5e0d3] bg-[#faf7ee] p-3.5 sm:p-4">
      <div className="mb-2.5 flex items-center justify-between text-xs">
        <span className="font-semibold text-[#141414]">{title}</span>
        <span className="font-mono text-[10px] text-stone-500">
          {trail.length > 0 ? `${trail.length} GPS checkpoints` : `${pins.length} tracked units`}
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#e5e0d3] bg-[#f3efe3]">
        <svg viewBox="0 0 600 260" className="h-44 w-full sm:h-52">
          {/* Subtle city grid */}
          {[60, 120, 180, 240, 300, 360, 420, 480, 540].map((x) => (
            <line key={x} x1={x} y1={0} x2={x} y2={260} stroke="#e5e0d3" strokeWidth="1" />
          ))}
          {[50, 100, 150, 200].map((y) => (
            <line key={y} x1={0} y1={y} x2={600} y2={y} stroke="#e5e0d3" strokeWidth="1" />
          ))}

          {/* Arterial corridors */}
          <path d="M20 180 Q280 120 580 70" stroke="#d6d3cd" strokeWidth="4" fill="none" />
          <path d="M120 20 Q290 140 430 245" stroke="#d6d3cd" strokeWidth="3" fill="none" />

          {/* Zone labels */}
          <text x="275" y="108" fontSize="9" fill="#78716c" fontWeight="600">
            INDIRANAGAR HUB
          </text>
          <text x="180" y="198" fontSize="9" fill="#78716c" fontWeight="600">
            KORAMANGALA
          </text>
          <text x="455" y="138" fontSize="9" fill="#78716c" fontWeight="600">
            WHITEFIELD
          </text>

          {/* Route Breadcrumb Trail */}
          {trailPoints.length > 1 && (
            <polyline
              points={polyPoints}
              fill="none"
              stroke="#147d73"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
          )}

          {trailPoints.map((pt, idx) => (
            <g key={idx}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={idx === trailPoints.length - 1 ? 7 : 5}
                fill={idx === trailPoints.length - 1 ? "#147d73" : "#141414"}
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text x={pt.x + 10} y={pt.y + 3} fontSize="9" fill="#141414" fontWeight="600">
                {pt.label}
              </text>
            </g>
          ))}

          {/* Fleet Pins */}
          {pins.map((pin) => {
            const { x, y } = project(pin.lat, pin.lng);
            return (
              <g key={pin.id}>
                <circle
                  cx={x}
                  cy={y}
                  r={pin.active ? 7 : 5}
                  fill={pin.active ? "#147d73" : "#57534e"}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <text x={x + 9} y={y + 3} fontSize="8.5" fill="#141414" fontWeight="600">
                  {pin.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {trail.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {trail.map((pt, idx) => (
            <span
              key={idx}
              className="rounded-lg border border-[#e5e0d3] bg-white px-2.5 py-1 font-mono text-[10px] text-stone-700"
            >
              {pt.label} • {pt.speedKmh} km/h ({pt.lat.toFixed(3)}, {pt.lng.toFixed(3)})
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
