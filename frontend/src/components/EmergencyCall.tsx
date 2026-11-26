import { EMERGENCY_NUMBER } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function EmergencyCall({ className }: { className?: string }) {
  return (
    <a
      href={`tel:${EMERGENCY_NUMBER}`}
      className={cn("flex h-9 items-center gap-2 rounded-full bg-red-500/10 pl-4 pr-5 font-medium text-red-400 ring-1 ring-red-500/20 transition hover:bg-red-500/30", className)}
    >
      <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden />
      <span>Emergency: {EMERGENCY_NUMBER}</span>
    </a>
  );
}
