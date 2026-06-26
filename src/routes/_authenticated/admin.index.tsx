import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/format";
import { AdminPage } from "./admin";
import { listRefundsAdmin } from "@/services/refunds";
import { listReturnsAdmin } from "@/services/returns";
import { listReviewsAdmin } from "@/services/reviews";
import { listAuditLogs } from "@/services/audit-logs";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: Dashboard,
});

function Dashboard() {
  const { data: overview } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86400_000).toISOString();
      const [products, orders, customers, revenue, recentRevenue] = await Promise.all([
        supabase.from("products").select("id", { count: "exact", head: true }),
        supabase.from("orders").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("orders").select("total_cents").in("status", ["paid", "fulfilled", "shipped", "delivered"]),
        supabase.from("orders").select("total_cents, created_at").in("status", ["paid", "fulfilled", "shipped", "delivered"]).gte("created_at", since),
      ]);
      const totalRevenue = (revenue.data ?? []).reduce((s, r: { total_cents: number }) => s + (r.total_cents ?? 0), 0);
      // build 30-day series
      const buckets: { day: string; cents: number }[] = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400_000);
        buckets.push({ day: d.toISOString().slice(0, 10), cents: 0 });
      }
      const map = new Map(buckets.map((b) => [b.day, b]));
      (recentRevenue.data ?? []).forEach((r: { total_cents: number; created_at: string }) => {
        const k = r.created_at.slice(0, 10);
        const b = map.get(k);
        if (b) b.cents += r.total_cents ?? 0;
      });
      const series = Array.from(map.values());
      const maxVal = Math.max(1, ...series.map((s) => s.cents));
      return { products: products.count ?? 0, orders: orders.count ?? 0, customers: customers.count ?? 0, revenue: totalRevenue, series, maxVal };
    },
  });

  const { data: lowStock = [] } = useQuery({
    queryKey: ["admin-low-stock"],
    queryFn: async () => {
      const { data } = await supabase
        .from("product_variants")
        .select("id, sku, stock, products(name, slug)")
        .lte("stock", 5)
        .order("stock", { ascending: true })
        .limit(8);
      return (data ?? []) as Array<{ id: string; sku: string | null; stock: number; products: { name: string; slug: string } | null }>;
    },
  });

  const { data: pendingReviews = 0 } = useQuery({
    queryKey: ["admin-pending-reviews-count"],
    queryFn: async () => (await listReviewsAdmin("pending")).length,
  });
  const { data: openRefunds = 0 } = useQuery({
    queryKey: ["admin-open-refunds-count"],
    queryFn: async () => (await listRefundsAdmin("requested")).length,
  });
  const { data: openReturns = 0 } = useQuery({
    queryKey: ["admin-open-returns-count"],
    queryFn: async () => (await listReturnsAdmin("requested")).length,
  });
  const { data: recentAudits = [] } = useQuery({
    queryKey: ["admin-recent-audits"],
    queryFn: () => listAuditLogs({ limit: 6 }),
  });

  const stats = [
    { label: "Revenue", value: formatINR(overview?.revenue ?? 0) },
    { label: "Orders", value: overview?.orders ?? 0 },
    { label: "Products", value: overview?.products ?? 0 },
    { label: "Customers", value: overview?.customers ?? 0 },
  ];

  const queues = [
    { label: "Pending reviews", value: pendingReviews, to: "/admin/reviews" as const },
    { label: "Open refunds", value: openRefunds, to: "/admin/refunds" as const },
    { label: "Open returns", value: openReturns, to: "/admin/returns" as const },
    { label: "Low-stock variants", value: lowStock.length, to: "/admin/inventory" as const },
  ];

  return (
    <AdminPage title="Dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="border border-border bg-background p-6">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{s.label}</p>
            <p className="mt-2 font-display text-3xl">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {queues.map((q) => (
          <Link key={q.label} to={q.to} className="border border-border bg-background p-5 transition-colors hover:bg-secondary/40">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{q.label}</p>
            <p className="mt-2 font-display text-2xl">{q.value}</p>
            <p className="mt-2 text-xs underline">Open queue →</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="border border-border bg-background p-6 lg:col-span-2">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Revenue · last 30 days</p>
          <div className="mt-4 flex h-40 items-end gap-1">
            {(overview?.series ?? []).map((b) => (
              <div key={b.day} className="flex-1" title={`${b.day} · ${formatINR(b.cents)}`}>
                <div className="w-full bg-foreground/80" style={{ height: `${(b.cents / (overview?.maxVal ?? 1)) * 100}%`, minHeight: b.cents > 0 ? 2 : 0 }} />
              </div>
            ))}
          </div>
        </div>

        <div className="border border-border bg-background p-6">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Low stock</p>
          <ul className="mt-3 divide-y divide-border text-sm">
            {lowStock.map((v) => (
              <li key={v.id} className="flex items-center justify-between py-2">
                <span className="truncate">{v.products?.name ?? v.sku}</span>
                <span className={v.stock <= 0 ? "text-destructive font-medium" : "text-muted-foreground"}>{v.stock}</span>
              </li>
            ))}
            {lowStock.length === 0 && <li className="py-2 text-muted-foreground">All stock healthy.</li>}
          </ul>
        </div>
      </div>

      <div className="mt-8 border border-border bg-background p-6">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Recent admin activity</p>
          <Link to="/admin/audit-logs" className="text-xs underline">View all</Link>
        </div>
        <ul className="divide-y divide-border text-sm">
          {recentAudits.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><span className="font-medium">{l.action}</span> · {l.entity_type}{l.entity_id ? ` ${l.entity_id.slice(0, 8)}` : ""}</span>
              <span className="text-xs text-muted-foreground">{l.actor_email ?? "—"} · {new Date(l.created_at).toLocaleString()}</span>
            </li>
          ))}
          {recentAudits.length === 0 && <li className="py-2 text-muted-foreground">No activity yet.</li>}
        </ul>
      </div>
    </AdminPage>
  );
}
