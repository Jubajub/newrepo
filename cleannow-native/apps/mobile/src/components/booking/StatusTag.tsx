import { BOOKING_STATUS_LABELS, type BookingStatus } from "@cleannow/shared";
import { Tag } from "../ui";

const TONES = { PENDING: "sun", ACCEPTED: "brand", ON_THE_WAY: "brand", IN_PROGRESS: "brand", COMPLETED: "ok", CANCELLED: "danger" } as const;

export function StatusTag({ status }: { status: BookingStatus }) {
  return <Tag label={BOOKING_STATUS_LABELS[status]} tone={TONES[status]} />;
}
