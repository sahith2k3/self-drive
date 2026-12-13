"use client";

import { Printer } from "lucide-react";

export function PrintInvoiceButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f4c3a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a382b] print:hidden"
    >
      <Printer className="h-3.5 w-3.5" />
      Print / Save PDF Invoice
    </button>
  );
}
