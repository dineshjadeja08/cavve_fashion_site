import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, X } from "lucide-react";
import { AdminPage } from "./admin";
import { listCouponsAdmin, upsertCoupon, deleteCoupon, type Coupon } from "@/services/coupons";
import { recordAuditLog } from "@/lib/audit.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/admin/coupons")({
  component: CouponsAdmin,
});

function CouponsAdmin() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin-coupons"], queryFn: listCouponsAdmin });
  const [editing, setEditing] = useState<Coupon | null>(null);
  const blank = { id: "", code: "", discount_type: "percent", discount_value: 10, min_subtotal_cents: 0, max_uses: null, used_count: 0, starts_at: null, expires_at: null, is_active: true } as Coupon;

  return (
    <AdminPage title="Coupons" action={<Button onClick={() => setEditing(blank)}><Plus className="mr-2 h-4 w-4" /> New coupon</Button>}>
      <div className="border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground">
            <tr><th className="p-3">Code</th><th className="p-3">Discount</th><th className="p-3">Usage</th><th className="p-3">Status</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id} className="border-b border-border">
                <td className="p-3 font-medium">{c.code}</td>
                <td className="p-3">{c.discount_type === "percent" ? `${c.discount_value}%` : `₹${c.discount_value}`}</td>
                <td className="p-3 text-muted-foreground">{c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ""}</td>
                <td className="p-3">{c.is_active ? "Active" : "Inactive"}</td>
                <td className="p-3 text-right">
                  <button onClick={async () => { if (confirm("Delete?")) { await deleteCoupon(c.id); await recordAuditLog({ data: { action: "coupon.delete", entity_type: "coupon", entity_id: c.id, before: c } }).catch(() => {}); qc.invalidateQueries(); toast.success("Deleted"); } }}><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
            {data.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No coupons yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && <Drawer c={editing} onClose={() => setEditing(null)} onSaved={() => { qc.invalidateQueries(); setEditing(null); }} />}
    </AdminPage>
  );
}

function Drawer({ c, onClose, onSaved }: { c: Coupon; onClose: () => void; onSaved: () => void }) {
  const [x, setX] = useState<Coupon>(c);
  const save = async () => {
    if (!x.code) { toast.error("Code required"); return; }
    const payload = { ...x, code: x.code.trim().toUpperCase() };
    if (!payload.id) delete (payload as Partial<Coupon>).id;
    const _c = await upsertCoupon(payload); await recordAuditLog({ data: { action: c.id ? "coupon.update" : "coupon.create", entity_type: "coupon", entity_id: (_c as { id: string } | null)?.id ?? null, before: c.id ? c : null, after: _c as never } }).catch(() => {});
    toast.success("Saved"); onSaved();
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <aside className="ml-auto h-full w-full max-w-md overflow-y-auto bg-background p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between"><h2 className="font-display text-2xl">{x.id ? "Edit" : "New"} coupon</h2><button onClick={onClose}><X className="h-5 w-5" /></button></div>
        <div className="grid gap-4">
          <div><Label>Code</Label><Input value={x.code} onChange={(e) => setX({ ...x, code: e.target.value.toUpperCase() })} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Type</Label>
              <select className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={x.discount_type} onChange={(e) => setX({ ...x, discount_type: e.target.value as Coupon["discount_type"] })}>
                <option value="percent">Percent</option>
                <option value="fixed">Fixed ₹</option>
              </select>
            </div>
            <div><Label>Value</Label><Input type="number" value={String(x.discount_value)} onChange={(e) => setX({ ...x, discount_value: Number(e.target.value) })} /></div>
          </div>
          <div><Label>Min subtotal (₹)</Label><Input type="number" value={String((x.min_subtotal_cents ?? 0) / 100)} onChange={(e) => setX({ ...x, min_subtotal_cents: Math.round(Number(e.target.value) * 100) })} /></div>
          <div><Label>Max uses (blank = unlimited)</Label><Input type="number" value={x.max_uses ?? ""} onChange={(e) => setX({ ...x, max_uses: e.target.value ? Number(e.target.value) : null })} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={x.is_active} onChange={(e) => setX({ ...x, is_active: e.target.checked })} /> Active</label>
          <div className="mt-2 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></div>
        </div>
      </aside>
    </div>
  );
}
