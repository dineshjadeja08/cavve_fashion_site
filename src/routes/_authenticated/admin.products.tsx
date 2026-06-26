import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { AdminPage } from "./admin";
import { listAllProductsAdmin, upsertProduct, deleteProduct, addProductImage, deleteProductImage, type Product } from "@/services/products";
import { listAllCollectionsAdmin } from "@/services/collections";
import { formatINR, slugify } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/admin/products")({
  component: ProductsAdmin,
});

function ProductsAdmin() {
  const qc = useQueryClient();
  const { data: products = [] } = useQuery({ queryKey: ["admin-products"], queryFn: listAllProductsAdmin });
  const { data: collections = [] } = useQuery({ queryKey: ["admin-collections"], queryFn: listAllCollectionsAdmin });
  const [editing, setEditing] = useState<Product | null>(null);

  const blank = {
    id: "", slug: "", name: "", description: "", short_description: "",
    price_cents: 0, compare_at_cents: null, currency: "INR",
    collection_id: null, material: "", care: "",
    is_active: true, is_featured: false, tags: [],
    product_images: [],
  } as unknown as Product;

  return (
    <AdminPage title="Products" action={<Button onClick={() => setEditing(blank)}><Plus className="mr-2 h-4 w-4" /> New product</Button>}>
      <div className="overflow-x-auto border border-border bg-background">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-widest text-muted-foreground">
            <tr><th className="p-3">Product</th><th className="p-3">Price</th><th className="p-3">Status</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-border">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-10 overflow-hidden bg-secondary">
                      {p.product_images?.[0] && <img src={p.product_images[0].url} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">/{p.slug}</div>
                    </div>
                  </div>
                </td>
                <td className="p-3">{formatINR(p.price_cents, p.currency)}</td>
                <td className="p-3"><span className={p.is_active ? "text-foreground" : "text-muted-foreground"}>{p.is_active ? "Active" : "Hidden"}</span>{p.is_featured && <span className="ml-2 text-xs uppercase tracking-widest text-accent-foreground">Featured</span>}</td>
                <td className="p-3 text-right">
                  <button className="mr-2" onClick={() => setEditing(p)} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                  <button onClick={async () => { if (confirm("Delete?")) { await deleteProduct(p.id); qc.invalidateQueries(); toast.success("Deleted"); } }} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
            {products.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No products yet.</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && <ProductDrawer product={editing} collections={collections} onClose={() => setEditing(null)} onSaved={() => { qc.invalidateQueries(); setEditing(null); }} />}
    </AdminPage>
  );
}

function ProductDrawer({ product, collections, onClose, onSaved }: { product: Product; collections: { id: string; name: string }[]; onClose: () => void; onSaved: () => void }) {
  const [p, setP] = useState<Product>(product);
  const [priceRupees, setPriceRupees] = useState(String((product.price_cents ?? 0) / 100));
  const [compareRupees, setCompareRupees] = useState(product.compare_at_cents ? String(product.compare_at_cents / 100) : "");
  const [imgUrl, setImgUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  const save = async () => {
    if (!p.name || !p.slug) { toast.error("Name and slug required"); return; }
    setBusy(true);
    try {
      const payload = {
        ...p,
        price_cents: Math.round(parseFloat(priceRupees || "0") * 100),
        compare_at_cents: compareRupees ? Math.round(parseFloat(compareRupees) * 100) : null,
      };
      delete (payload as Partial<Product>).product_images;
      delete (payload as Partial<Product>).product_variants;
      if (!payload.id) delete (payload as Partial<Product>).id;
      const saved = await upsertProduct(payload);
      toast.success("Saved");
      if (!p.id) setP({ ...p, id: saved.id });
      onSaved();
    } catch (e: unknown) { toast.error(e instanceof Error ? e.message : "Save failed"); }
    finally { setBusy(false); }
  };

  const addImg = async () => {
    if (!p.id) { toast.error("Save the product first"); return; }
    if (!imgUrl) return;
    await addProductImage(p.id, imgUrl, p.name, (p.product_images?.length ?? 0));
    setImgUrl(""); qc.invalidateQueries(); onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <aside className="ml-auto h-full w-full max-w-2xl overflow-y-auto bg-background p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-display text-2xl">{p.id ? "Edit product" : "New product"}</h2>
          <button onClick={onClose}><X className="h-5 w-5" /></button>
        </div>
        <div className="grid gap-4">
          <Field label="Name" value={p.name} onChange={(v) => setP({ ...p, name: v, slug: p.slug || slugify(v) })} />
          <Field label="Slug" value={p.slug} onChange={(v) => setP({ ...p, slug: slugify(v) })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Price (₹)" value={priceRupees} onChange={setPriceRupees} type="number" />
            <Field label="Compare-at (₹)" value={compareRupees} onChange={setCompareRupees} type="number" />
          </div>
          <div>
            <Label>Collection</Label>
            <select className="mt-1 block h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={p.collection_id ?? ""} onChange={(e) => setP({ ...p, collection_id: e.target.value || null })}>
              <option value="">— None —</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <Label>Short description</Label>
            <Textarea value={p.short_description ?? ""} onChange={(e) => setP({ ...p, short_description: e.target.value })} rows={2} />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea value={p.description ?? ""} onChange={(e) => setP({ ...p, description: e.target.value })} rows={5} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Material" value={p.material ?? ""} onChange={(v) => setP({ ...p, material: v })} />
            <Field label="Care" value={p.care ?? ""} onChange={(v) => setP({ ...p, care: v })} />
          </div>
          <div className="flex gap-6 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={p.is_active} onChange={(e) => setP({ ...p, is_active: e.target.checked })} /> Active</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={p.is_featured} onChange={(e) => setP({ ...p, is_featured: e.target.checked })} /> Featured</label>
          </div>

          {p.id && (
            <div>
              <Label>Images</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {(p.product_images ?? []).map((img) => (
                  <div key={img.id} className="relative h-24 w-20 overflow-hidden bg-secondary">
                    <img src={img.url} alt="" className="h-full w-full object-cover" />
                    <button onClick={async () => { await deleteProductImage(img.id); onSaved(); }} className="absolute right-0 top-0 bg-background/90 p-0.5"><X className="h-3 w-3" /></button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <Input placeholder="Image URL" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} />
                <Button variant="outline" onClick={addImg}>Add</Button>
              </div>
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1" />
    </div>
  );
}
