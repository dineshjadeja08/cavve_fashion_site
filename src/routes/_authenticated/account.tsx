import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { listMyOrders } from "@/services/orders";
import { listMyRefunds, createRefundRequest } from "@/services/refunds";
import { listMyReturns, createReturnRequest } from "@/services/returns";
import { useAuth, useIsAdmin } from "@/lib/use-auth";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "Account — CAVVE" }] }),
  component: AccountPage,
});

type OrderRow = {
  id: string;
  order_number: string;
  status: string;
  total_cents: number;
  created_at: string;
  order_items?: { id: string; product_name: string; quantity: number; unit_price_cents: number }[];
};

const refundSchema = z.object({
  reason: z.string().trim().min(5, "Add a short reason").max(1000),
  amount_cents: z.number().int().positive(),
});

const returnSchema = z.object({
  reason: z.string().trim().min(5, "Add a short reason").max(1000),
});

function AccountPage() {
  const { user } = useAuth();
  const isAdmin = useIsAdmin(user?.id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: orders = [] } = useQuery({
    queryKey: ["my-orders", user?.id], enabled: !!user,
    queryFn: () => listMyOrders(user!.id) as Promise<OrderRow[]>,
  });
  const { data: refunds = [] } = useQuery({
    queryKey: ["my-refunds", user?.id], enabled: !!user, queryFn: () => listMyRefunds(),
  });
  const { data: returns = [] } = useQuery({
    queryKey: ["my-returns", user?.id], enabled: !!user, queryFn: () => listMyReturns(),
  });

  const signOut = async () => {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const eligible = useMemo(() => orders.filter((o) => ["paid", "fulfilled", "shipped", "delivered"].includes(o.status)), [orders]);

  return (
    <div className="container-x py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-8">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">My account</p>
          <h1 className="mt-2 font-display text-4xl">Hello{user?.user_metadata?.full_name ? `, ${user.user_metadata.full_name}` : ""}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{user?.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && <Link to="/admin"><Button variant="outline">Admin</Button></Link>}
          <Link to="/wishlist"><Button variant="outline">Wishlist</Button></Link>
          <Button variant="outline" onClick={signOut}>Sign out</Button>
        </div>
      </div>

      <Tabs defaultValue="orders" className="mt-10">
        <TabsList>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="refunds">Refunds</TabsTrigger>
          <TabsTrigger value="returns">Returns</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="mt-6">
          {orders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {orders.map((o) => (
                <li key={o.id} className="grid gap-2 py-5 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-center">
                  <div>
                    <p className="text-sm font-medium">{o.order_number}</p>
                    <p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className="text-xs uppercase tracking-widest text-muted-foreground">{o.status}</span>
                  <span className="text-sm">{o.order_items?.length ?? 0} items</span>
                  <span className="text-sm font-medium">{formatINR(o.total_cents)}</span>
                  <div className="flex gap-2">
                    <RefundDialog order={o} />
                    <ReturnDialog order={o} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="refunds" className="mt-6">
          {refunds.length === 0 ? (
            <p className="text-sm text-muted-foreground">No refund requests.</p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {refunds.map((r) => (
                <li key={r.id} className="grid gap-1 py-5 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                  <div>
                    <p className="text-sm font-medium">{formatINR(r.amount_cents)} · {r.reason}</p>
                    <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className="text-xs uppercase tracking-widest text-muted-foreground">{r.status}</span>
                  {r.admin_notes && <p className="text-xs text-muted-foreground sm:col-span-3">Admin: {r.admin_notes}</p>}
                </li>
              ))}
            </ul>
          )}
          {eligible.length === 0 && refunds.length === 0 && (
            <p className="mt-2 text-xs text-muted-foreground">You can request a refund on paid or fulfilled orders.</p>
          )}
        </TabsContent>

        <TabsContent value="returns" className="mt-6">
          {returns.length === 0 ? (
            <p className="text-sm text-muted-foreground">No return requests.</p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {returns.map((r) => (
                <li key={r.id} className="grid gap-1 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <p className="text-sm font-medium">{r.reason}</p>
                    <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</p>
                    {r.tracking_number && <p className="text-xs text-muted-foreground">Tracking: {r.tracking_number}</p>}
                  </div>
                  <span className="text-xs uppercase tracking-widest text-muted-foreground">{r.status}</span>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function RefundDialog({ order }: { order: OrderRow }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState(String(order.total_cents / 100));
  const [busy, setBusy] = useState(false);
  const eligible = ["paid", "fulfilled", "shipped", "delivered"].includes(order.status);

  const submit = async () => {
    const amount_cents = Math.round(Number(amount) * 100);
    const parsed = refundSchema.safeParse({ reason, amount_cents });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Invalid"); return; }
    if (amount_cents > order.total_cents) { toast.error("Amount exceeds order total"); return; }
    setBusy(true);
    try {
      await createRefundRequest({ order_id: order.id, reason, amount_cents });
      toast.success("Refund requested");
      setOpen(false); setReason("");
      qc.invalidateQueries({ queryKey: ["my-refunds"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  };

  if (!eligible) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="ghost" size="sm">Refund</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Request refund · {order.order_number}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label className="text-xs">Amount (₹)</Label>
            <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} max={order.total_cents / 100} />
          </div>
          <div>
            <Label className="text-xs">Reason</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} rows={4} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Submitting…" : "Submit"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReturnDialog({ order }: { order: OrderRow }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const eligible = ["delivered", "shipped", "fulfilled"].includes(order.status);

  const submit = async () => {
    const parsed = returnSchema.safeParse({ reason });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Invalid"); return; }
    const items = Object.entries(picked).filter(([, q]) => q > 0).map(([id, q]) => ({ order_item_id: id, quantity: q }));
    if (items.length === 0) { toast.error("Select at least one item"); return; }
    setBusy(true);
    try {
      await createReturnRequest({ order_id: order.id, reason, items });
      toast.success("Return requested");
      setOpen(false); setReason(""); setPicked({});
      qc.invalidateQueries({ queryKey: ["my-returns"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  };

  if (!eligible) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="ghost" size="sm">Return</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Return items · {order.order_number}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <ul className="divide-y divide-border border-y border-border">
            {(order.order_items ?? []).map((it) => (
              <li key={it.id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <p className="text-sm">{it.product_name}</p>
                  <p className="text-xs text-muted-foreground">Qty {it.quantity} · {formatINR(it.unit_price_cents)}</p>
                </div>
                <Input
                  type="number" min={0} max={it.quantity}
                  value={picked[it.id] ?? 0}
                  onChange={(e) => setPicked({ ...picked, [it.id]: Math.min(it.quantity, Math.max(0, Number(e.target.value) || 0)) })}
                  className="w-20"
                />
              </li>
            ))}
          </ul>
          <div>
            <Label className="text-xs">Reason</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Submitting…" : "Submit"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
