import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listProducts } from "@/services/products";
import { listCollections } from "@/services/collections";
import { listTags } from "@/services/tags";
import { ProductCard } from "@/components/shop/ProductCard";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/shop")({
  head: () => ({
    meta: [
      { title: "Shop — CAVVE" },
      { name: "description", content: "Shop the full CAVVE collection — refined essentials and seasonal pieces." },
      { property: "og:title", content: "Shop — CAVVE" },
      { property: "og:description", content: "Shop the full CAVVE collection." },
    ],
  }),
  component: ShopPage,
});

function ShopPage() {
  const [search, setSearch] = useState("");
  const [collection, setCollection] = useState<string>("");
  const [tag, setTag] = useState<string>("");
  const { data: products = [], isLoading } = useQuery({
    queryKey: ["shop", search, collection, tag],
    queryFn: () => listProducts({
      search: search || undefined,
      collectionSlug: collection || undefined,
      tagSlug: tag || undefined,
    }),
  });
  const { data: collections = [] } = useQuery({ queryKey: ["collections"], queryFn: () => listCollections() });
  const { data: tags = [] } = useQuery({ queryKey: ["tags"], queryFn: () => listTags() });

  return (
    <div className="container-x py-12">
      <header className="mb-10 flex flex-col gap-2 border-b border-border pb-8">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">The Edit</p>
        <h1 className="text-4xl md:text-5xl">Shop</h1>
      </header>

      <div className="mb-6 grid gap-4 md:grid-cols-[1fr_auto]">
        <Input placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={collection} onChange={(e) => setCollection(e.target.value)}>
          <option value="">All collections</option>
          {collections.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
      </div>

      {tags.length > 0 && (
        <div className="mb-8 flex flex-wrap gap-2">
          <button
            onClick={() => setTag("")}
            className={`border px-3 py-1 text-xs uppercase tracking-widest ${tag === "" ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground"}`}
          >All</button>
          {tags.map((t) => (
            <button
              key={t.id}
              onClick={() => setTag(t.slug)}
              className={`border px-3 py-1 text-xs uppercase tracking-widest ${tag === t.slug ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground"}`}
            >{t.name}</button>
          ))}
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : products.length === 0 ? (
        <p className="text-sm text-muted-foreground">No pieces match your search.</p>
      ) : (
        <div className="grid gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
}
