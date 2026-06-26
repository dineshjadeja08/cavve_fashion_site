import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, X } from "lucide-react";
import { AdminPage } from "./admin";
import {
  listShippingZones, listShippingMethods, listShippingRates,
  upsertShippingZone, deleteShippingZone,
  upsertShippingMethod, deleteShippingMethod,
  upsertShippingRate, deleteShippingRate,
  type ShippingZone, type ShippingMethod, type ShippingRate,
} from "@/services/shipping";
import { recordAuditLog } from "@/lib/audit.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/admin/shipping")({
  component: ShippingAdmin,
});

function ShippingAdmin() {
  const [tab, setTab] = useState<"zones" | "methods" | "rates">("zones");
  return (
    <AdminPage title="Shipping">
      <div className="mb-6 flex gap-1 border-b border-border">
        {(["zones", "methods", "rates"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm uppercase tracking-widest ${tab === t ? "border-b-2 border-foreground -mb-px" : "text-muted-foreground"}`}>{t}</button>
        ))}
      </div>
      {tab === "zones" && <ZonesTab />}
      {tab === "methods" && <MethodsTab />}
      {tab === "rates" && <RatesTab />}
    </AdminPage>
  );
}

function ZonesTab() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin-shipping-zones"], queryFn: listShippingZones });
  const [editing, setEditing] = useState<ShippingZone | null>(null);
  const blank = { id: "", name: "", countries: [], postal_prefixes: [], is_active: true } as ShippingZone;

  return (
    <>
      <div className="mb-4 flex justify-end"><Button onClick={() => setEditing(blank)}><Plus className="mr-2 h-4 w-4" /> New zone</Button></div>
      <div className="border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground"><tr><th className="p-3">Name</th><th className="p-3">Countries</th><th className="p-3">Prefixes</th><th className="p-3">Active</th><th className="p-3"></th></tr></thead>
          <tbody>
            {data.map((z) => (
              <tr key={z.id} className="border-b border-border cursor-pointer hover:bg-secondary/30" onClick={() => setEditing(z)}>
                <td className="p-3 font-medium">{z.name}</td>
                <td className="p-3">{z.countries.join(", ") || "—"}</td>
                <td className="p-3">{z.postal_prefixes.join(", ") || "—"}</td>
                <td className="p-3">{z.is_active ? "Yes" : "No"}</td>
                <td className="p-3 text-right"><button onClick={async (e) => { e.stopPropagation(); if (confirm("Delete zone?")) { await deleteShippingZone(z.id); await recordAuditLog({ data: { action: "shipping.zone.delete", entity_type: "shipping_zone", entity_id: z.id, before: z } }).catch(() => {}); qc.invalidateQueries(); toast.success("Deleted"); } }}><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
            {data.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No zones.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && (
        <Drawer title={editing.id ? "Edit zone" : "New zone"} onClose={() => setEditing(null)}>
          <ZoneForm z={editing} onSaved={() => { qc.invalidateQueries(); setEditing(null); }} />
        </Drawer>
      )}
    </>
  );
}

function ZoneForm({ z, onSaved }: { z: ShippingZone; onSaved: () => void }) {
  const [x, setX] = useState(z);
  const save = async () => {
    if (!x.name) { toast.error("Name required"); return; }
    const payload = { ...x };
    if (!payload.id) delete (payload as Partial<ShippingZone>).id;
    const _sz = await upsertShippingZone(payload); await recordAuditLog({ data: { action: z.id ? "shipping.zone.update" : "shipping.zone.create", entity_type: "shipping_zone", entity_id: (_sz as { id: string }).id, before: z.id ? z : null, after: _sz as never } }).catch(() => {});
    toast.success("Saved"); onSaved();
  };
  return (
    <div className="grid gap-4">
      <div><Label>Name</Label><Input value={x.name} onChange={(e) => setX({ ...x, name: e.target.value })} /></div>
      <div><Label>Countries (comma ISO, e.g. IN,US)</Label><Input value={x.countries.join(",")} onChange={(e) => setX({ ...x, countries: e.target.value.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean) })} /></div>
      <div><Label>Postal prefixes (comma)</Label><Input value={x.postal_prefixes.join(",")} onChange={(e) => setX({ ...x, postal_prefixes: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={x.is_active} onChange={(e) => setX({ ...x, is_active: e.target.checked })} /> Active</label>
      <div className="flex justify-end"><Button onClick={save}>Save</Button></div>
    </div>
  );
}

function MethodsTab() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin-shipping-methods"], queryFn: listShippingMethods });
  const [editing, setEditing] = useState<ShippingMethod | null>(null);
  const blank = { id: "", code: "", name: "", description: null, estimated_days_min: null, estimated_days_max: null, is_active: true, sort_order: 0 } as ShippingMethod;

  return (
    <>
      <div className="mb-4 flex justify-end"><Button onClick={() => setEditing(blank)}><Plus className="mr-2 h-4 w-4" /> New method</Button></div>
      <div className="border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground"><tr><th className="p-3">Code</th><th className="p-3">Name</th><th className="p-3">ETA</th><th className="p-3">Active</th><th className="p-3"></th></tr></thead>
          <tbody>
            {data.map((m) => (
              <tr key={m.id} className="border-b border-border cursor-pointer hover:bg-secondary/30" onClick={() => setEditing(m)}>
                <td className="p-3 font-mono text-xs">{m.code}</td>
                <td className="p-3 font-medium">{m.name}</td>
                <td className="p-3">{m.estimated_days_min ?? "—"}–{m.estimated_days_max ?? "—"} d</td>
                <td className="p-3">{m.is_active ? "Yes" : "No"}</td>
                <td className="p-3 text-right"><button onClick={async (e) => { e.stopPropagation(); if (confirm("Delete?")) { await deleteShippingMethod(m.id); await recordAuditLog({ data: { action: "shipping.method.delete", entity_type: "shipping_method", entity_id: m.id, before: m } }).catch(() => {}); qc.invalidateQueries(); toast.success("Deleted"); } }}><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
            {data.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No methods.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && (
        <Drawer title={editing.id ? "Edit method" : "New method"} onClose={() => setEditing(null)}>
          <MethodForm m={editing} onSaved={() => { qc.invalidateQueries(); setEditing(null); }} />
        </Drawer>
      )}
    </>
  );
}

function MethodForm({ m, onSaved }: { m: ShippingMethod; onSaved: () => void }) {
  const [x, setX] = useState(m);
  const save = async () => {
    if (!x.code || !x.name) { toast.error("Code & name required"); return; }
    const payload = { ...x };
    if (!payload.id) delete (payload as Partial<ShippingMethod>).id;
    const _sm = await upsertShippingMethod(payload); await recordAuditLog({ data: { action: m.id ? "shipping.method.update" : "shipping.method.create", entity_type: "shipping_method", entity_id: (_sm as { id: string }).id, before: m.id ? m : null, after: _sm as never } }).catch(() => {});
    toast.success("Saved"); onSaved();
  };
  return (
    <div className="grid gap-4">
      <div><Label>Code</Label><Input value={x.code} onChange={(e) => setX({ ...x, code: e.target.value })} /></div>
      <div><Label>Name</Label><Input value={x.name} onChange={(e) => setX({ ...x, name: e.target.value })} /></div>
      <div><Label>Description</Label><Input value={x.description ?? ""} onChange={(e) => setX({ ...x, description: e.target.value || null })} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Min days</Label><Input type="number" value={x.estimated_days_min ?? ""} onChange={(e) => setX({ ...x, estimated_days_min: e.target.value ? Number(e.target.value) : null })} /></div>
        <div><Label>Max days</Label><Input type="number" value={x.estimated_days_max ?? ""} onChange={(e) => setX({ ...x, estimated_days_max: e.target.value ? Number(e.target.value) : null })} /></div>
      </div>
      <div><Label>Sort order</Label><Input type="number" value={x.sort_order} onChange={(e) => setX({ ...x, sort_order: Number(e.target.value) })} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={x.is_active} onChange={(e) => setX({ ...x, is_active: e.target.checked })} /> Active</label>
      <div className="flex justify-end"><Button onClick={save}>Save</Button></div>
    </div>
  );
}

function RatesTab() {
  const qc = useQueryClient();
  const { data: rates = [] } = useQuery({ queryKey: ["admin-shipping-rates"], queryFn: listShippingRates });
  const { data: zones = [] } = useQuery({ queryKey: ["admin-shipping-zones"], queryFn: listShippingZones });
  const { data: methods = [] } = useQuery({ queryKey: ["admin-shipping-methods"], queryFn: listShippingMethods });
  const [editing, setEditing] = useState<ShippingRate | null>(null);
  const blank = { id: "", zone_id: zones[0]?.id ?? "", method_id: methods[0]?.id ?? "", price_cents: 19900, free_threshold_cents: null, min_subtotal_cents: 0, max_subtotal_cents: null, is_active: true } as ShippingRate;
  const zoneName = (id: string) => zones.find((z) => z.id === id)?.name ?? id.slice(0, 8);
  const methodName = (id: string) => methods.find((m) => m.id === id)?.name ?? id.slice(0, 8);

  return (
    <>
      <div className="mb-4 flex justify-end"><Button onClick={() => setEditing(blank)} disabled={!zones.length || !methods.length}><Plus className="mr-2 h-4 w-4" /> New rate</Button></div>
      <div className="border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground"><tr><th className="p-3">Zone</th><th className="p-3">Method</th><th className="p-3">Price ₹</th><th className="p-3">Free over ₹</th><th className="p-3">Active</th><th className="p-3"></th></tr></thead>
          <tbody>
            {rates.map((r) => (
              <tr key={r.id} className="border-b border-border cursor-pointer hover:bg-secondary/30" onClick={() => setEditing(r)}>
                <td className="p-3">{zoneName(r.zone_id)}</td>
                <td className="p-3">{methodName(r.method_id)}</td>
                <td className="p-3">{(r.price_cents / 100).toFixed(2)}</td>
                <td className="p-3">{r.free_threshold_cents !== null ? (r.free_threshold_cents / 100).toFixed(2) : "—"}</td>
                <td className="p-3">{r.is_active ? "Yes" : "No"}</td>
                <td className="p-3 text-right"><button onClick={async (e) => { e.stopPropagation(); if (confirm("Delete?")) { await deleteShippingRate(r.id); await recordAuditLog({ data: { action: "shipping.rate.delete", entity_type: "shipping_rate", entity_id: r.id, before: r } }).catch(() => {}); qc.invalidateQueries(); toast.success("Deleted"); } }}><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
            {rates.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No rates.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && (
        <Drawer title={editing.id ? "Edit rate" : "New rate"} onClose={() => setEditing(null)}>
          <RateForm r={editing} zones={zones} methods={methods} onSaved={() => { qc.invalidateQueries(); setEditing(null); }} />
        </Drawer>
      )}
    </>
  );
}

function RateForm({ r, zones, methods, onSaved }: { r: ShippingRate; zones: ShippingZone[]; methods: ShippingMethod[]; onSaved: () => void }) {
  const [x, setX] = useState(r);
  const save = async () => {
    const payload = { ...x };
    if (!payload.id) delete (payload as Partial<ShippingRate>).id;
    const _sr = await upsertShippingRate(payload); await recordAuditLog({ data: { action: r.id ? "shipping.rate.update" : "shipping.rate.create", entity_type: "shipping_rate", entity_id: (_sr as { id: string }).id, before: r.id ? r : null, after: _sr as never } }).catch(() => {});
    toast.success("Saved"); onSaved();
  };
  return (
    <div className="grid gap-4">
      <div><Label>Zone</Label><select className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={x.zone_id} onChange={(e) => setX({ ...x, zone_id: e.target.value })}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></div>
      <div><Label>Method</Label><select className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={x.method_id} onChange={(e) => setX({ ...x, method_id: e.target.value })}>{methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
      <div><Label>Price (₹)</Label><Input type="number" value={x.price_cents / 100} onChange={(e) => setX({ ...x, price_cents: Math.round(Number(e.target.value) * 100) })} /></div>
      <div><Label>Free over (₹, blank = never)</Label><Input type="number" value={x.free_threshold_cents !== null ? x.free_threshold_cents / 100 : ""} onChange={(e) => setX({ ...x, free_threshold_cents: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Min subtotal (₹)</Label><Input type="number" value={x.min_subtotal_cents / 100} onChange={(e) => setX({ ...x, min_subtotal_cents: Math.round(Number(e.target.value) * 100) })} /></div>
        <div><Label>Max subtotal (₹, blank)</Label><Input type="number" value={x.max_subtotal_cents !== null ? x.max_subtotal_cents / 100 : ""} onChange={(e) => setX({ ...x, max_subtotal_cents: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={x.is_active} onChange={(e) => setX({ ...x, is_active: e.target.checked })} /> Active</label>
      <div className="flex justify-end"><Button onClick={save}>Save</Button></div>
    </div>
  );
}

function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <aside className="ml-auto h-full w-full max-w-md overflow-y-auto bg-background p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between"><h2 className="font-display text-2xl">{title}</h2><button onClick={onClose}><X className="h-5 w-5" /></button></div>
        {children}
      </aside>
    </div>
  );
}
