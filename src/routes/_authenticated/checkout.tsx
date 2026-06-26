import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { getCart, cartSubtotalCents, clearCart } from "@/services/cart";
import { createOrder, type Address } from "@/services/orders";
import { applyCoupon } from "@/services/coupons";
import type { ShippingQuote } from "@/services/shipping";
import { createRazorpayOrder, verifyRazorpayPayment } from "@/lib/razorpay.functions";
import { useAuth } from "@/lib/use-auth";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShippingCalculator } from "@/components/shop/ShippingCalculator";

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({ meta: [{ title: "Checkout — CAVVE" }] }),
  component: CheckoutPage,
});

const SHIPPING_FLAT_CENTS = 19900; // fallback ₹199 when no zones configured

function CheckoutPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: items = [] } = useQuery({ queryKey: ["cart", user?.id], enabled: !!user, queryFn: () => getCart(user!.id) });
  const subtotal = cartSubtotalCents(items);
  const [discount, setDiscount] = useState(0);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [shippingQuote, setShippingQuote] = useState<ShippingQuote | null>(null);
  const shipping = subtotal > 0 ? (shippingQuote ? shippingQuote.price_cents : SHIPPING_FLAT_CENTS) : 0;
  const total = Math.max(0, subtotal - discount) + shipping;

  const [addr, setAddr] = useState<Address>({
    full_name: "", phone: "", line1: "", line2: "",
    city: "", state: "", postal_code: "", country: "IN",
  });
  const [busy, setBusy] = useState(false);
  const createRzpOrder = useServerFn(createRazorpayOrder);
  const verifyRzp = useServerFn(verifyRazorpayPayment);

  const onApply = async () => {
    const r = await applyCoupon(couponCode, subtotal);
    if ("error" in r) { toast.error(r.error); return; }
    setDiscount(r.discount_cents); setAppliedCode(r.coupon.code);
    toast.success(`Applied ${r.coupon.code}`);
  };

  const placeOrder = async () => {
    if (!user || items.length === 0) return;
    if (!addr.full_name || !addr.phone || !addr.line1 || !addr.city || !addr.state || !addr.postal_code) {
      toast.error("Please complete the shipping address"); return;
    }
    if (typeof window === "undefined" || !window.Razorpay) {
      toast.error("Payment gateway loading. Please retry in a moment."); return;
    }
    setBusy(true);
    try {
      const orderItems = items.map((i) => ({
        product_id: i.product_id, variant_id: i.variant_id,
        product_name: i.products?.name ?? "Item",
        variant_label: i.product_variants ? [i.product_variants.size, i.product_variants.color].filter(Boolean).join(" / ") : null,
        unit_price_cents: i.product_variants?.price_cents ?? i.products?.price_cents ?? 0,
        quantity: i.quantity,
        image_url: i.products?.product_images?.[0]?.url ?? null,
      }));
      const order = await createOrder({
        user_id: user.id, items: orderItems,
        subtotal_cents: subtotal, discount_cents: discount, shipping_cents: shipping, tax_cents: 0,
        total_cents: total, shipping_address: addr, coupon_code: appliedCode,
      });

      const rzp = await createRzpOrder({ data: { amount_cents: total, order_id: order.id, currency: "INR" } });

      const checkout = new window.Razorpay({
        key: rzp.key_id,
        amount: rzp.amount,
        currency: rzp.currency,
        order_id: rzp.razorpay_order_id,
        name: "CAVVE",
        description: `Order ${order.order_number ?? ""}`.trim(),
        prefill: { name: addr.full_name, contact: addr.phone, email: user.email ?? "" },
        notes: { internal_order_id: order.id },
        theme: { color: "#111111" },
        handler: async (resp: unknown) => {
          const r = resp as { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
          try {
            await verifyRzp({ data: { order_id: order.id, ...r } });
            await clearCart(user.id);
            qc.invalidateQueries({ queryKey: ["cart"] });
            toast.success("Payment successful");
            navigate({ to: "/account" });
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Verification failed");
          }
        },
        modal: { ondismiss: () => { setBusy(false); toast.message("Payment cancelled"); } },
      });
      checkout.on("payment.failed", (resp: unknown) => {
        const r = resp as { error?: { description?: string } };
        toast.error(r.error?.description ?? "Payment failed");
        setBusy(false);
      });
      checkout.open();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Could not place order");
      setBusy(false);
    }
  };

  if (items.length === 0) return (
    <div className="container-x py-20 text-center">
      <h1 className="font-display text-3xl">Nothing to check out</h1>
      <Link to="/shop" className="mt-4 inline-block border-b border-foreground pb-0.5 text-sm uppercase tracking-widest">Continue shopping</Link>
    </div>
  );

  return (
    <div className="container-x py-12">
      <h1 className="font-display text-4xl md:text-5xl">Checkout</h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section>
            <h2 className="text-xs uppercase tracking-[0.18em]">Shipping</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" value={addr.full_name} onChange={(v) => setAddr({ ...addr, full_name: v })} />
              <Field label="Phone" value={addr.phone} onChange={(v) => setAddr({ ...addr, phone: v })} />
              <Field label="Address line 1" value={addr.line1} onChange={(v) => setAddr({ ...addr, line1: v })} className="sm:col-span-2" />
              <Field label="Address line 2" value={addr.line2 ?? ""} onChange={(v) => setAddr({ ...addr, line2: v })} className="sm:col-span-2" />
              <Field label="City" value={addr.city} onChange={(v) => setAddr({ ...addr, city: v })} />
              <Field label="State" value={addr.state} onChange={(v) => setAddr({ ...addr, state: v })} />
              <Field label="Postal code" value={addr.postal_code} onChange={(v) => setAddr({ ...addr, postal_code: v })} />
              <Field label="Country" value={addr.country} onChange={(v) => setAddr({ ...addr, country: v })} />
            </div>
          </section>

          <ShippingCalculator
            country={addr.country}
            postalCode={addr.postal_code}
            subtotalCents={subtotal}
            selectedRateId={shippingQuote?.rate.id ?? null}
            onSelect={setShippingQuote}
          />

          <section>
            <h2 className="text-xs uppercase tracking-[0.18em]">Payment</h2>
            <div className="mt-4 border border-border p-4 text-sm text-muted-foreground">
              Secure payments by Razorpay — UPI, cards, netbanking & wallets. You'll be redirected to a secure checkout when you place your order.
            </div>
          </section>
        </div>

        <aside className="h-fit border border-border p-6">
          <h3 className="text-xs uppercase tracking-[0.18em]">Order</h3>
          <ul className="mt-4 divide-y divide-border text-sm">
            {items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 py-3">
                <span className="line-clamp-1">{i.products?.name} × {i.quantity}</span>
                <span>{formatINR((i.product_variants?.price_cents ?? i.products?.price_cents ?? 0) * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <Input placeholder="Coupon code" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} />
            <Button variant="outline" onClick={onApply}>Apply</Button>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-accent-foreground"><dt>Discount</dt><dd>-{formatINR(discount)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{formatINR(shipping)}</dd></div>
          </dl>
          <div className="mt-4 flex justify-between border-t border-border pt-4 text-base">
            <span>Total</span><span>{formatINR(total)}</span>
          </div>
          <Button onClick={placeOrder} size="lg" className="mt-6 w-full" disabled={busy}>{busy ? "Placing…" : "Place order"}</Button>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, className }: { label: string; value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div className={className}>
      <Label className="text-xs">{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} className="mt-1" />
    </div>
  );
}
