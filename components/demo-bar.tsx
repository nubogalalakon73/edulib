import { Info } from "lucide-react";
import type { Dictionary } from "@/lib/dictionaries";

export function DemoBar({ t }: { t: Dictionary }) {
  return (
    <div className="bg-ink text-white">
      <div className="container-edu flex items-center justify-center gap-2 py-2 text-center text-[10.5px] leading-snug text-white/85 sm:text-[11.5px]">
        <Info className="h-3.5 w-3.5 shrink-0 text-orange" aria-hidden="true" />
        <span>{t.demoBar}</span>
      </div>
    </div>
  );
}
