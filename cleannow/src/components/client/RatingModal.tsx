"use client";

import { useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api-client";
import type { BookingDTO } from "@/lib/dto";
import { Modal } from "@/components/ui/Modal";
import { StarsInput } from "@/components/ui/Stars";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

const RATING_HINTS = ["", "Très décevant", "Décevant", "Correct", "Très bien", "Parfait !"];

export function RatingModal({
  booking,
  onClose,
  onRated,
}: {
  booking: BookingDTO;
  onClose: () => void;
  onRated: (booking: BookingDTO) => void;
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ booking: BookingDTO }>("/api/reviews", {
        method: "POST",
        space: "client",
        body: { bookingId: booking.id, rating, comment },
      });
      onRated(result.booking);
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  }

  return (
    <Modal title="Comment s'est passé votre ménage ?" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-center text-sm text-slate-600">
          Notez la prestation de <strong>{booking.cleaner?.fullName ?? "votre prestataire"}</strong>
        </p>
        <StarsInput value={rating} onChange={setRating} />
        <p className="text-center text-sm font-medium text-amber-600">{RATING_HINTS[rating]}</p>
        <div>
          <label htmlFor="comment" className="mb-1 block text-sm font-medium text-slate-700">
            Commentaire <span className="font-normal text-slate-400">(facultatif)</span>
          </label>
          <textarea
            id="comment"
            rows={3}
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Un mot pour votre prestataire…"
            className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
        {error ? <Alert>{error}</Alert> : null}
        <button
          type="button"
          onClick={() => void submit()}
          disabled={pending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {pending ? <Spinner className="text-white" /> : null}
          Envoyer mon avis
        </button>
      </div>
    </Modal>
  );
}
