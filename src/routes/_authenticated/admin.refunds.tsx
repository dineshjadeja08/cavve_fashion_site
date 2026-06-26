import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AdminPage } from "./admin";
import { listRefundsAdmin, updateRefund, type RefundStatus, type RefundRequest } from "@/services/refunds";
import { recordAuditLog } from "@/lib/audit.functions";
import { notifyUser } from "@/lib/notify.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/refunds")({
  component: RefundsAdmin,
});

const TABS: (RefundStatus | "all")[] = ["requested", "approved", "rejected", "processed", "all"];

function RefundsAdmin() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<RefundStatus | "all">("requested");
  const { data = [] } = useQuery({ queryKey: ["admin-refunds", tab], queryFn: () => listRefundsAdmin(tab === "all" ? undefined : tab) });
  const [draft, setDraft] = useState<Record<string, { notes: string; refundId: string }>>({});

  const apply = async (r: RefundRequest, status: RefundStatus) => {
    const d = draft[r.id] ?? { notes: r.admin_notes ?? "", refundId: r.payment_refund_id ?? "" };
    const patch = {
      status,
      admin_notes: d.notes || null,
      payment_refund_id: d.refundId || null,
      processed_at: status === "processed" ? new Date().toISOString() : r.processed_at,
    };
    await updateRefund(r.id, patch);
    await recordAuditLog({ data: {
      action: `refund.${status}`,
      entity_type: "refund_request",
      entity_id: r.id,
      before: { status: r.status, admin_notes: r.admin_notes, payment_refund_id: r.payment_refund_id },
      after: patch,
    }}).catch(() => {});
    await notifyUser({ data: {
      user_id: r.user_id,
      type: `refund.${status}`,
      title: `Refund ${status}`,
      body: `Your refund of ${formatINR(r.amount_cents)} for order ${r.order_id.slice(0, 8)} is now ${status}.`,
      link: `/account`,
    }}).catch(() => {});
    toast.success(`Refund ${status}`);
    qc.invalidateQueries({ queryKey: ["admin-refunds"] });
  };

  return (
    <AdminPage title="Refund Requests">
      <div className="mb-6 flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm uppercase tracking-widest ${tab === t ? "border-b-2 border-foreground -mb-px" : "text-muted-foreground"}`}>{t}</button>
        ))}
      </div>
      <div className="grid gap-4">
        {data.map((r) => {
          const d = draft[r.id] ?? { notes: r.admin_notes ?? "", refundId: r.payment_refund_id ?? "" };
          return (
            <div key={r.id} className="border border-border bg-background p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">Order {r.order_id.slice(0, 8)} · {formatINR(r.amount_cents)}</p>
                  <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">{r.reason}</p>
                  <p className="mt-2 text-xs text-muted-foreground">User {r.user_id.slice(0, 8)} · {new Date(r.created_at).toLocaleString()}</p>
                </div>
                <span className="text-xs uppercase tracking-widest">{r.status}</span>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div><label className="text-xs uppercase tracking-widest text-muted-foreground">Admin notes</label><Textarea value={d.notes} onChange={(e) => setDraft({ ...draft, [r.id]: { ...d, notes: e.target.value } })} /></div>
                <div><label className="text-xs uppercase tracking-widest text-muted-foreground">Payment refund ID</label><Input value={d.refundId} onChange={(e) => setDraft({ ...draft, [r.id]: { ...d, refundId: e.target.value } })} placeholder="rfnd_..." /></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.status !== "approved" && <Button size="sm" onClick={() => apply(r, "approved")}>Approve</Button>}
                {r.status !== "rejected" && <Button size="sm" variant="outline" onClick={() => apply(r, "rejected")}>Reject</Button>}
                {r.status !== "processed" && <Button size="sm" variant="secondary" onClick={() => apply(r, "processed")}>Mark processed</Button>}
              </div>
            </div>
          );
        })}
        {data.length === 0 && <p className="p-10 text-center text-sm text-muted-foreground">No refund requests.</p>}
      </div>
    </AdminPage>
  );
}
