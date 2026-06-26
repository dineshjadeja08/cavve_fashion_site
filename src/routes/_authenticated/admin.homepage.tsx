import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { AdminPage } from "./admin";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Block = {
  id: string; block_type: string; title: string | null; subtitle: string | null;
  cta_label: string | null; cta_href: string | null; image_url: string | null;
  sort_order: number; is_active: boolean;
};

export const Route = createFileRoute("/_authenticated/admin/homepage")({
  component: HomepageAdmin,
});

function HomepageAdmin() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["homepage-blocks"],
    queryFn: async () => {
      const { data, error } = await supabase.from("homepage_blocks").select("*").order("sort_order");
      if (error) throw error;
      return (data ?? []) as Block[];
    },
  });
  const [draft, setDraft] = useState<Partial<Block>>({ block_type: "hero", is_active: true, sort_order: 0 });

  const add = async () => {
    if (!draft.block_type) return;
    const { error } = await supabase.from("homepage_blocks").insert(draft as never);
    if (error) toast.error(error.message); else { toast.success("Block added"); qc.invalidateQueries(); setDraft({ block_type: "hero", is_active: true, sort_order: 0 }); }
  };
  const del = async (id: string) => {
    await supabase.from("homepage_blocks").delete().eq("id", id);
    qc.invalidateQueries();
  };
  const update = async (id: string, patch: Partial<Block>) => {
    await supabase.from("homepage_blocks").update(patch as never).eq("id", id);
    qc.invalidateQueries();
  };

  return (
    <AdminPage title="Homepage CMS">
      <div className="space-y-4">
        {data.map((b) => (
          <div key={b.id} className="border border-border bg-background p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-muted-foreground">{b.block_type}</span>
                <h3 className="font-display text-xl">{b.title ?? "Untitled"}</h3>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={b.is_active} onChange={(e) => update(b.id, { is_active: e.target.checked })} /> Active</label>
                <button onClick={() => del(b.id)}><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Lab label="Title"><Input defaultValue={b.title ?? ""} onBlur={(e) => update(b.id, { title: e.target.value })} /></Lab>
              <Lab label="Subtitle"><Input defaultValue={b.subtitle ?? ""} onBlur={(e) => update(b.id, { subtitle: e.target.value })} /></Lab>
              <Lab label="Image URL"><Input defaultValue={b.image_url ?? ""} onBlur={(e) => update(b.id, { image_url: e.target.value })} /></Lab>
              <Lab label="CTA label"><Input defaultValue={b.cta_label ?? ""} onBlur={(e) => update(b.id, { cta_label: e.target.value })} /></Lab>
              <Lab label="CTA href"><Input defaultValue={b.cta_href ?? ""} onBlur={(e) => update(b.id, { cta_href: e.target.value })} /></Lab>
              <Lab label="Sort order"><Input type="number" defaultValue={b.sort_order} onBlur={(e) => update(b.id, { sort_order: Number(e.target.value) })} /></Lab>
            </div>
          </div>
        ))}

        <div className="border border-dashed border-border bg-background p-4">
          <h3 className="text-xs uppercase tracking-widest">Add block</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Lab label="Type">
              <select className="block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={draft.block_type} onChange={(e) => setDraft({ ...draft, block_type: e.target.value })}>
                <option value="hero">Hero</option>
                <option value="banner">Banner</option>
                <option value="featured_collection">Featured collection</option>
                <option value="featured_products">Featured products</option>
                <option value="editorial">Editorial text</option>
              </select>
            </Lab>
            <Lab label="Title"><Input value={draft.title ?? ""} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Lab>
            <Lab label="Image URL"><Input value={draft.image_url ?? ""} onChange={(e) => setDraft({ ...draft, image_url: e.target.value })} /></Lab>
            <Lab label="Sort order"><Input type="number" value={draft.sort_order ?? 0} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })} /></Lab>
          </div>
          <Button className="mt-3" onClick={add}><Plus className="mr-2 h-4 w-4" /> Add block</Button>
        </div>
      </div>
    </AdminPage>
  );
}

function Lab({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><Label className="text-xs">{label}</Label><div className="mt-1">{children}</div></div>;
}
