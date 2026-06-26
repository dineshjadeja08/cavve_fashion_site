import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AdminPage } from "./admin";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/analytics")({
  component: AnalyticsAdmin,
});

function AnalyticsAdmin() {
  const { data } = useQuery({
    queryKey: ["analytics"],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86400_000).toISOString();
      const [paid, recent, topProducts] = await Promise.all([
        supabase.from("orders").select("total_cents,created_at").gte("created_at", since).in("status", ["paid","fulfilled","shipped","delivered"]),
        supabase.from("orders").select("id,order_number,total_cents,created_at,status").order("created_at", { ascending: false }).limit(10),
        supabase.from("order_items").select("product_name,quantity,unit_price_cents").order("quantity", { ascending: false }).limit(10),
      ]);
      const rev = (paid.data ?? []).reduce((s, r: { total_cents: number }) => s + r.total_cents, 0);
      const count = paid.data?.length ?? 0;
      const aov = count > 0 ? rev / count : 0;
      return { rev, count, aov, recent: recent.data ?? [], topProducts: topProducts.data ?? [] };
    },
  });

  return (
    <AdminPage title="Analytics">
      <p className="mb-6 text-sm text-muted-foreground">Last 30 days</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Revenue" value={formatINR(data?.rev ?? 0)} />
        <Stat label="Orders" value={String(data?.count ?? 0)} />
        <Stat label="Avg order value" value={formatINR(Math.round(data?.aov ?? 0))} />
      </div>

      <h2 className="mt-10 text-xs uppercase tracking-widest">Recent orders</h2>
      <div className="mt-3 border border-border bg-background">
        <table className="w-full text-sm">
          <tbody>
            {(data?.recent ?? []).map((o) => (
              <tr key={o.id} className="border-b border-border">
                <td className="p-3 font-medium">{o.order_number}</td>
                <td className="p-3 text-muted-foreground">{new Date(o.created_at).toLocaleDateString()}</td>
                <td className="p-3">{o.status}</td>
                <td className="p-3 text-right">{formatINR(o.total_cents)}</td>
              </tr>
            ))}
            {(data?.recent ?? []).length === 0 && <tr><td className="p-6 text-center text-muted-foreground">No orders yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border bg-background p-6">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-3xl">{value}</p>
    </div>
  );
}
