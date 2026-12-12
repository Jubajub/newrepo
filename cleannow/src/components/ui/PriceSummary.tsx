import type { PriceBreakdown } from "@/lib/pricing";
import { formatEuro } from "@/lib/format";

export function PriceSummary({ price }: { price: PriceBreakdown }) {
  return (
    <dl className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-sm">
      <div className="flex justify-between text-slate-600">
        <dt>
          Ménage {price.durationHours} h × {formatEuro(price.hourlyRate)}
        </dt>
        <dd>{formatEuro(price.basePrice)}</dd>
      </div>
      {price.optionLines.map((line) => (
        <div key={line.label} className="flex justify-between text-slate-600">
          <dt>{line.label}</dt>
          <dd>{formatEuro(line.amount)}</dd>
        </div>
      ))}
      <div className="flex justify-between text-slate-600">
        <dt>Frais de service (12 %)</dt>
        <dd>{formatEuro(price.serviceFee)}</dd>
      </div>
      <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-slate-900">
        <dt>Total TTC</dt>
        <dd>{formatEuro(price.totalPrice)}</dd>
      </div>
    </dl>
  );
}
