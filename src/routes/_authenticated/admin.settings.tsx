import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { AdminPage } from "./admin";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  component: SettingsAdmin,
});

type Settings = {
  store_name?: string;
  support_email?: string;
  currency?: string;
  shipping_flat_cents?: number;
  free_shipping_threshold_cents?: number;
};

function SettingsAdmin() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_settings").select("*").eq("key", "general").maybeSingle();
      if (error) throw error;
      return (data?.value ?? {}) as Settings;
    },
  });
  const [s, setS] = useState<Settings>({});
  useEffect(() => { if (data) setS(data); }, [data]);

  const save = async () => {
    const { error } = await supabase.from("site_settings").upsert({ key: "general", value: s as never });
    if (error) toast.error(error.message); else { toast.success("Saved"); qc.invalidateQueries(); }
  };

  return (
    <AdminPage title="Settings">
      <div className="grid max-w-xl gap-4">
        <Lab label="Store name"><Input value={s.store_name ?? ""} onChange={(e) => setS({ ...s, store_name: e.target.value })} /></Lab>
        <Lab label="Support email"><Input value={s.support_email ?? ""} onChange={(e) => setS({ ...s, support_email: e.target.value })} /></Lab>
        <Lab label="Currency"><Input value={s.currency ?? "INR"} onChange={(e) => setS({ ...s, currency: e.target.value })} /></Lab>
        <Lab label="Flat shipping (₹)"><Input type="number" value={String((s.shipping_flat_cents ?? 0) / 100)} onChange={(e) => setS({ ...s, shipping_flat_cents: Math.round(Number(e.target.value) * 100) })} /></Lab>
        <Lab label="Free shipping above (₹)"><Input type="number" value={String((s.free_shipping_threshold_cents ?? 0) / 100)} onChange={(e) => setS({ ...s, free_shipping_threshold_cents: Math.round(Number(e.target.value) * 100) })} /></Lab>
        <Button onClick={save} className="mt-2 w-fit">Save settings</Button>

        <div className="mt-8 border border-border bg-background p-4 text-sm">
          <h3 className="text-xs uppercase tracking-widest">Razorpay</h3>
          <p className="mt-2 text-muted-foreground">Add <code className="font-mono">RAZORPAY_KEY_ID</code> and <code className="font-mono">RAZORPAY_KEY_SECRET</code> as secrets to enable live payments. Until then, orders are stored as <em>Pending</em>.</p>
        </div>
      </div>
    </AdminPage>
  );
}

function Lab({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><Label>{label}</Label><div className="mt-1">{children}</div></div>;
}
