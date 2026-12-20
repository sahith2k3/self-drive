"use client";

import { useId } from "react";

interface BrandLogoProps {
  variant?: "navbar" | "stacked";
  className?: string;
}

export function BrandLogo({ variant = "navbar", className = "" }: BrandLogoProps) {
  const gradId = useId().replace(/:/g, "");

  const Emblem = (
    <svg
      viewBox="0 0 180 155"
      fill="none"
      aria-hidden="true"
      className={variant === "stacked" ? "h-24 w-28" : "h-9 w-10 shrink-0 sm:h-10 sm:w-11"}
    >
      <defs>
        <linearGradient id={gradId} x1="20" y1="10" x2="155" y2="148" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E9F9B" />
          <stop offset="50%" stopColor="#28BF94" />
          <stop offset="100%" stopColor="#43DC85" />
        </linearGradient>
      </defs>
      {/* Rounded Car Outline */}
      <path
        d="M32 56C20 56 14 62 14 70C14 77 20 80 27 80H37M143 80H153C160 80 166 77 166 70C166 62 160 56 148 56H134C127 30 110 15 90 15C70 15 53 30 46 56H32Z"
        stroke={`url(#${gradId})`}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Split Window */}
      <path
        d="M58 52C63 34 75 26 90 26C105 26 117 34 122 52H58Z"
        stroke={`url(#${gradId})`}
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      <path
        d="M87 27V52"
        stroke={`url(#${gradId})`}
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Wheels */}
      <circle
        cx="54"
        cy="79"
        r="14"
        fill="#FAF6EA"
        stroke={`url(#${gradId})`}
        strokeWidth="6"
      />
      <circle
        cx="126"
        cy="79"
        r="14"
        fill="#FAF6EA"
        stroke={`url(#${gradId})`}
        strokeWidth="6"
      />
      <path
        d="M70 80H110"
        stroke={`url(#${gradId})`}
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Landscape Pin Shield */}
      <path
        d="M32 92C38 112 58 132 90 149C122 132 142 112 148 92L138 85C132 93 120 96 112 88C103 97 97 97 90 91C83 97 77 97 68 88C60 96 48 93 42 85L32 92Z"
        stroke={`url(#${gradId})`}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Mountain Peaks */}
      <path
        d="M54 112L76 97L90 107L106 98L122 109"
        stroke={`url(#${gradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Pine Trees */}
      <path
        d="M93 112V138M93 116L86 122M93 116L100 122M93 123L85 130M93 123L101 130"
        stroke={`url(#${gradId})`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M115 107V131M115 111L109 117M115 111L121 117M115 118L108 124M115 118L122 124"
        stroke={`url(#${gradId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Breeze / Horizon Lines */}
      <path
        d="M51 120H68M61 127H78"
        stroke={`url(#${gradId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );

  if (variant === "stacked") {
    return (
      <div
        className={`inline-flex flex-col items-center rounded-2xl border border-[#e5e0d3] bg-[#faf6ea] px-6 py-4 shadow-sm ${className}`}
      >
        {Emblem}
        <div className="mt-1 bg-gradient-to-r from-[#178a82] via-[#21b38c] to-[#32cc80] bg-clip-text text-xl font-black tracking-[0.14em] text-transparent">
          OWNCARS
        </div>
        <div className="-mt-0.5 font-serif text-xs font-semibold italic tracking-wide text-[#178a82]">
          Keep Moving
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span className="flex h-10 w-11 items-center justify-center rounded-xl border border-[#e5e0d3] bg-[#faf6ea] p-1 shadow-xs transition-transform group-hover:scale-105 sm:h-11 sm:w-12">
        {Emblem}
      </span>
      <div className="leading-none">
        <div className="bg-gradient-to-r from-[#147d75] via-[#1ea987] to-[#2bc47e] bg-clip-text text-base font-black tracking-[0.1em] text-transparent sm:text-lg">
          OWNCARS
        </div>
        <div className="mt-0.5 font-serif text-[11px] font-semibold italic tracking-wide text-[#147d75] sm:text-xs">
          Keep Moving
        </div>
      </div>
    </div>
  );
}
