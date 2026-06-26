import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AdminPage } from "./admin";
import { listReturnsAdmin, updateReturn, getReturnItems, type ReturnStatus, type ReturnRequest } from "@/services/returns";
import { recordAuditLog } from "@/lib/audit.functions";
import { notifyUser } from "@/lib/notify.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/admin/returns")({
  component: ReturnsAdmin,
});

const TABS: (ReturnStatus | "all")[] = ["requested", "approved", "rejected", "received", "completed", "all"];

function ReturnsAdmin() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<ReturnStatus | "all">("requested");
  const { data = [] } = useQuery({ queryKey: ["admin-returns", tab], queryFn: () => listReturnsAdmin(tab === "all" ? undefined : tab) });
  const [draft, setDraft] = useState<Record<string, { notes: string; tracking: string }>>({});
  const [openId, setOpenId] = useState<string | null>(null);

  const apply = async (r: ReturnRequest, status: ReturnStatus) => {
    const d = draft[r.id] ?? { notes: r.admin_notes ?? "", tracking: r.tracking_number ?? "" };
    const patch = { status, admin_notes: d.notes || null, tracking_number: d.tracking || null };
    await updateReturn(r.id, patch);
    await recordAuditLog({ data: {
      action: `return.${status}`,
      entity_type: "return_request",
      entity_id: r.id,
      before: { status: r.status, admin_notes: r.admin_notes, tracking_number: r.tracking_number },
      after: patch,
    }}).catch(() => {});
    await notifyUser({ data: {
      user_id: r.user_id,
      type: `return.${status}`,
      title: `Return ${status}`,
      body: `Your return for order ${r.order_id.slice(0, 8)} is now ${status}.${d.tracking ? ` Tracking: ${d.tracking}.` : ""}`,
      link: `/account`,
    }}).catch(() => {});
    toast.success(`Return ${status}`);
    qc.invalidateQueries({ queryKey: ["admin-returns"] });
  };

  return (
    <AdminPage title="Return Requests">
      <div className="mb-6 flex flex-wrap gap-1 border-b border-border">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm uppercase tracking-widest ${tab === t ? "border-b-2 border-foreground -mb-px" : "text-muted-foreground"}`}>{t}</button>
        ))}
      </div>
      <div className="grid gap-4">
        {data.map((r) => {
          const d = draft[r.id] ?? { notes: r.admin_notes ?? "", tracking: r.tracking_number ?? "" };
          return (
            <div key={r.id} className="border border-border bg-background p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">Order {r.order_id.slice(0, 8)}</p>
                  <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">{r.reason}</p>
                  <p className="mt-2 text-xs text-muted-foreground">User {r.user_id.slice(0, 8)} · {new Date(r.created_at).toLocaleString()}</p>
                </div>
                <span className="text-xs uppercase tracking-widest">{r.status}</span>
              </div>
              <button className="mt-2 text-xs underline" onClick={() => setOpenId(openId === r.id ? null : r.id)}>{openId === r.id ? "Hide items" : "View items"}</button>
              {openId === r.id && <ReturnItems id={r.id} />}
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div><label className="text-xs uppercase tracking-widest text-muted-foreground">Admin notes</label><Textarea value={d.notes} onChange={(e) => setDraft({ ...draft, [r.id]: { ...d, notes: e.target.value } })} /></div>
                <div><label className="text-xs uppercase tracking-widest text-muted-foreground">Tracking number</label><Input value={d.tracking} onChange={(e) => setDraft({ ...draft, [r.id]: { ...d, tracking: e.target.value } })} /></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.status !== "approved" && <Button size="sm" onClick={() => apply(r, "approved")}>Approve</Button>}
                {r.status !== "rejected" && <Button size="sm" variant="outline" onClick={() => apply(r, "rejected")}>Reject</Button>}
                {r.status !== "received" && <Button size="sm" variant="secondary" onClick={() => apply(r, "received")}>Mark received</Button>}
                {r.status !== "completed" && <Button size="sm" variant="secondary" onClick={() => apply(r, "completed")}>Complete</Button>}
              </div>
            </div>
          );
        })}
        {data.length === 0 && <p className="p-10 text-center text-sm text-muted-foreground">No return requests.</p>}
      </div>
    </AdminPage>
  );
}

function ReturnItems({ id }: { id: string }) {
  const { data = [] } = useQuery({ queryKey: ["return-items", id], queryFn: () => getReturnItems(id) });
  return (
    <ul className="mt-2 grid gap-1 border-l border-border pl-3 text-xs text-muted-foreground">
      {data.map((it) => <li key={it.id}>Item {it.order_item_id.slice(0, 8)} × {it.quantity}{it.reason ? ` — ${it.reason}` : ""}</li>)}
      {data.length === 0 && <li>No items recorded.</li>}
    </ul>
  );
}
