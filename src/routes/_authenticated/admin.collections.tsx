import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { AdminPage } from "./admin";
import { listAllCollectionsAdmin, upsertCollection, deleteCollection, type Collection } from "@/services/collections";
import { slugify } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/admin/collections")({
  component: CollectionsAdmin,
});

function CollectionsAdmin() {
  const qc = useQueryClient();
  const { data: items = [] } = useQuery({ queryKey: ["admin-collections-all"], queryFn: listAllCollectionsAdmin });
  const [editing, setEditing] = useState<Collection | null>(null);
  const blank = { id: "", slug: "", name: "", description: "", image_url: "", is_featured: false, sort_order: 0, is_active: true } as Collection;

  return (
    <AdminPage title="Collections" action={<Button onClick={() => setEditing(blank)}><Plus className="mr-2 h-4 w-4" /> New collection</Button>}>
      <div className="overflow-x-auto border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground">
            <tr><th className="p-3">Name</th><th className="p-3">Slug</th><th className="p-3">Status</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-b border-border">
                <td className="p-3 font-medium">{c.name}</td>
                <td className="p-3 text-muted-foreground">/{c.slug}</td>
                <td className="p-3">{c.is_active ? "Active" : "Hidden"}{c.is_featured && " · Featured"}</td>
                <td className="p-3 text-right">
                  <button className="mr-2" onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></button>
                  <button onClick={async () => { if (confirm("Delete?")) { await deleteCollection(c.id); qc.invalidateQueries(); toast.success("Deleted"); } }}><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No collections yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && <Drawer c={editing} onClose={() => setEditing(null)} onSaved={() => { qc.invalidateQueries(); setEditing(null); }} />}
    </AdminPage>
  );
}

function Drawer({ c, onClose, onSaved }: { c: Collection; onClose: () => void; onSaved: () => void }) {
  const [x, setX] = useState<Collection>(c);
  const save = async () => {
    if (!x.name || !x.slug) { toast.error("Name and slug required"); return; }
    const payload = { ...x };
    if (!payload.id) delete (payload as Partial<Collection>).id;
    await upsertCollection(payload);
    toast.success("Saved"); onSaved();
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <aside className="ml-auto h-full w-full max-w-xl overflow-y-auto bg-background p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between"><h2 className="font-display text-2xl">{x.id ? "Edit" : "New"} collection</h2><button onClick={onClose}><X className="h-5 w-5" /></button></div>
        <div className="grid gap-4">
          <Lab label="Name"><Input value={x.name} onChange={(e) => setX({ ...x, name: e.target.value, slug: x.slug || slugify(e.target.value) })} /></Lab>
          <Lab label="Slug"><Input value={x.slug} onChange={(e) => setX({ ...x, slug: slugify(e.target.value) })} /></Lab>
          <Lab label="Description"><Textarea value={x.description ?? ""} onChange={(e) => setX({ ...x, description: e.target.value })} rows={3} /></Lab>
          <Lab label="Image URL"><Input value={x.image_url ?? ""} onChange={(e) => setX({ ...x, image_url: e.target.value })} /></Lab>
          <Lab label="Sort order"><Input type="number" value={String(x.sort_order)} onChange={(e) => setX({ ...x, sort_order: Number(e.target.value) })} /></Lab>
          <div className="flex gap-6 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={x.is_active} onChange={(e) => setX({ ...x, is_active: e.target.checked })} /> Active</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={x.is_featured} onChange={(e) => setX({ ...x, is_featured: e.target.checked })} /> Featured</label>
          </div>
          <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></div>
        </div>
      </aside>
    </div>
  );
}
function Lab({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><Label>{label}</Label><div className="mt-1">{children}</div></div>;
}
