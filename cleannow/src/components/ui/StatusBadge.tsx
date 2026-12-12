import type { BookingStatus } from "@prisma/client";
import { STATUS_LABELS } from "@/lib/booking-state";
import { STATUS_BADGE } from "@/lib/booking-ui";

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
