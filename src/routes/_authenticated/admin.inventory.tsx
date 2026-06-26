import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminPage } from "./admin";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/admin/inventory")({
  component: InventoryAdmin,
});

function InventoryAdmin() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["inventory"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_variants")
        .select("id, size, color, stock, sku, products(name, slug)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const update = async (id: string, stock: number) => {
    const { error } = await supabase.from("product_variants").update({ stock }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Stock updated"); qc.invalidateQueries(); }
  };

  return (
    <AdminPage title="Inventory">
      <div className="border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground">
            <tr><th className="p-3">Product</th><th className="p-3">Variant</th><th className="p-3">SKU</th><th className="p-3 w-32">Stock</th></tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id} className="border-b border-border">
                <td className="p-3">{(r as { products?: { name?: string } }).products?.name ?? "—"}</td>
                <td className="p-3">{[r.size, r.color].filter(Boolean).join(" / ") || "Default"}</td>
                <td className="p-3 text-muted-foreground">{r.sku ?? "—"}</td>
                <td className="p-3"><Input type="number" defaultValue={r.stock} onBlur={(e) => update(r.id, Number(e.target.value))} /></td>
              </tr>
            ))}
            {data.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No variants yet. Add product variants to manage inventory.</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}
