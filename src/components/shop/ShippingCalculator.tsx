import { useState } from "react";
import { toast } from "sonner";
import { quoteShipping, type ShippingQuote } from "@/services/shipping";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatINR } from "@/lib/format";

type Props = {
  country: string;
  postalCode: string;
  subtotalCents: number;
  selectedRateId: string | null;
  onSelect: (q: ShippingQuote | null) => void;
};

export function ShippingCalculator({ country, postalCode, subtotalCents, selectedRateId, onSelect }: Props) {
  const [pc, setPc] = useState(postalCode);
  const [c, setC] = useState(country || "IN");
  const [quotes, setQuotes] = useState<ShippingQuote[] | null>(null);
  const [busy, setBusy] = useState(false);

  const calc = async () => {
    if (!pc || !c) { toast.error("Enter country and postal code"); return; }
    setBusy(true);
    try {
      const q = await quoteShipping({ country: c, postal_code: pc, subtotal_cents: subtotalCents });
      setQuotes(q);
      if (q.length === 0) onSelect(null);
      else if (!q.find((x) => x.rate.id === selectedRateId)) onSelect(q[0]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not quote shipping");
    } finally { setBusy(false); }
  };

  return (
    <div className="border border-border p-4">
      <h3 className="text-xs uppercase tracking-[0.18em]">Shipping</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <Label className="text-xs">Country</Label>
          <Input value={c} onChange={(e) => setC(e.target.value.toUpperCase())} maxLength={2} className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">Postal code</Label>
          <Input value={pc} onChange={(e) => setPc(e.target.value)} className="mt-1" />
        </div>
        <div className="flex items-end">
          <Button type="button" variant="outline" onClick={calc} disabled={busy}>{busy ? "…" : "Calculate"}</Button>
        </div>
      </div>

      {quotes !== null && (
        <div className="mt-4">
          {quotes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No shipping available to this address. Contact support.</p>
          ) : (
            <ul className="divide-y divide-border">
              {quotes.map((q) => (
                <li key={q.rate.id} className="flex items-center justify-between py-2">
                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="radio"
                      name="ship-rate"
                      checked={selectedRateId === q.rate.id}
                      onChange={() => onSelect(q)}
                    />
                    <span>
                      <span className="font-medium">{q.method.name}</span>
                      {q.method.estimated_days_min !== null && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {q.method.estimated_days_min}–{q.method.estimated_days_max ?? q.method.estimated_days_min} days
                        </span>
                      )}
                    </span>
                  </label>
                  <span className="text-sm">{q.is_free ? "Free" : formatINR(q.price_cents)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
