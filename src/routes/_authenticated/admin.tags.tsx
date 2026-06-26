import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, X } from "lucide-react";
import { AdminPage } from "./admin";
import { listTags, upsertTag, deleteTag, type ProductTag } from "@/services/tags";
import { recordAuditLog } from "@/lib/audit.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/admin/tags")({
  component: TagsAdmin,
});

function slugify(s: string) { return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

function TagsAdmin() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin-tags"], queryFn: listTags });
  const [editing, setEditing] = useState<ProductTag | null>(null);
  const blank = { id: "", slug: "", name: "", description: null, created_at: "" } as ProductTag;

  return (
    <AdminPage title="Product Tags" action={<Button onClick={() => setEditing(blank)}><Plus className="mr-2 h-4 w-4" /> New tag</Button>}>
      <div className="border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground"><tr><th className="p-3">Name</th><th className="p-3">Slug</th><th className="p-3">Description</th><th className="p-3"></th></tr></thead>
          <tbody>
            {data.map((t) => (
              <tr key={t.id} className="border-b border-border cursor-pointer hover:bg-secondary/30" onClick={() => setEditing(t)}>
                <td className="p-3 font-medium">{t.name}</td>
                <td className="p-3 font-mono text-xs">{t.slug}</td>
                <td className="p-3 text-muted-foreground">{t.description ?? "—"}</td>
                <td className="p-3 text-right"><button onClick={async (e) => { e.stopPropagation(); if (confirm("Delete tag?")) { await deleteTag(t.id); await recordAuditLog({ data: { action: "tag.delete", entity_type: "product_tag", entity_id: t.id, before: t } }).catch(() => {}); qc.invalidateQueries(); toast.success("Deleted"); } }}><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}
            {data.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No tags yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && <TagDrawer t={editing} onClose={() => setEditing(null)} onSaved={() => { qc.invalidateQueries(); setEditing(null); }} />}
    </AdminPage>
  );
}

function TagDrawer({ t, onClose, onSaved }: { t: ProductTag; onClose: () => void; onSaved: () => void }) {
  const [x, setX] = useState(t);
  const save = async () => {
    if (!x.name) { toast.error("Name required"); return; }
    const payload = { ...x, slug: x.slug || slugify(x.name) };
    if (!payload.id) delete (payload as Partial<ProductTag>).id;
    delete (payload as Partial<ProductTag>).created_at;
    const saved = await upsertTag(payload);
    await recordAuditLog({ data: { action: t.id ? "tag.update" : "tag.create", entity_type: "product_tag", entity_id: saved.id, before: t.id ? t : null, after: saved } }).catch(() => {});
    toast.success("Saved"); onSaved();
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <aside className="ml-auto h-full w-full max-w-md overflow-y-auto bg-background p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between"><h2 className="font-display text-2xl">{x.id ? "Edit" : "New"} tag</h2><button onClick={onClose}><X className="h-5 w-5" /></button></div>
        <div className="grid gap-4">
          <div><Label>Name</Label><Input value={x.name} onChange={(e) => setX({ ...x, name: e.target.value, slug: x.id ? x.slug : slugify(e.target.value) })} /></div>
          <div><Label>Slug</Label><Input value={x.slug} onChange={(e) => setX({ ...x, slug: slugify(e.target.value) })} /></div>
          <div><Label>Description</Label><Input value={x.description ?? ""} onChange={(e) => setX({ ...x, description: e.target.value || null })} /></div>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></div>
        </div>
      </aside>
    </div>
  );
}
