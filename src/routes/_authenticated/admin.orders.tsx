import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminPage } from "./admin";
import { listAllOrdersAdmin, updateOrderStatus } from "@/services/orders";
import { recordAuditLog } from "@/lib/audit.functions";
import { notifyUser } from "@/lib/notify.functions";
import { formatINR } from "@/lib/format";

const STATUSES = ["pending", "paid", "fulfilled", "shipped", "delivered", "cancelled", "refunded"];

export const Route = createFileRoute("/_authenticated/admin/orders")({
  component: OrdersAdmin,
});

function OrdersAdmin() {
  const qc = useQueryClient();
  const { data: orders = [] } = useQuery({ queryKey: ["admin-orders"], queryFn: listAllOrdersAdmin });

  return (
    <AdminPage title="Orders">
      <div className="border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground">
            <tr><th className="p-3">Order</th><th className="p-3">Date</th><th className="p-3">Total</th><th className="p-3">Status</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-border">
                <td className="p-3 font-medium">{o.order_number}</td>
                <td className="p-3 text-muted-foreground">{new Date(o.created_at).toLocaleDateString()}</td>
                <td className="p-3">{formatINR(o.total_cents)}</td>
                <td className="p-3">
                  <select className="h-8 border border-input bg-transparent px-2 text-sm" value={o.status} onChange={async (e) => {
                    const newStatus = e.target.value;
                    const prev = o.status;
                    await updateOrderStatus(o.id, newStatus);
                    await recordAuditLog({ data: {
                      action: `order.status.${newStatus}`,
                      entity_type: "order",
                      entity_id: o.id,
                      before: { status: prev },
                      after: { status: newStatus },
                      metadata: { order_number: o.order_number },
                    }}).catch(() => {});
                    if (o.user_id) {
                      await notifyUser({ data: {
                        user_id: o.user_id,
                        type: `order.${newStatus}`,
                        title: `Order ${o.order_number} ${newStatus}`,
                        body: `Your order is now marked as ${newStatus}.`,
                        link: `/account`,
                      }}).catch(() => {});
                    }
                    toast.success("Status updated"); qc.invalidateQueries();
                  }}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No orders yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}
