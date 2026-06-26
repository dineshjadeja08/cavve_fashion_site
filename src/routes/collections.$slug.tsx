import { createFileRoute, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getCollectionBySlug } from "@/services/collections";
import { listProducts } from "@/services/products";
import { ProductCard } from "@/components/shop/ProductCard";

export const Route = createFileRoute("/collections/$slug")({
  component: CollectionDetail,
});

function CollectionDetail() {
  const { slug } = Route.useParams();
  const { data: collection, isLoading } = useQuery({ queryKey: ["collection", slug], queryFn: () => getCollectionBySlug(slug) });
  const { data: products = [] } = useQuery({ queryKey: ["collection-products", slug], queryFn: () => listProducts({ collectionSlug: slug }) });

  if (isLoading) return <div className="container-x py-20"><p className="text-sm text-muted-foreground">Loading…</p></div>;
  if (!collection) throw notFound();

  return (
    <div>
      <section className="relative h-[55vh] min-h-[360px] overflow-hidden">
        {collection.image_url ? (
          <img src={collection.image_url} alt={collection.name} className="absolute inset-0 h-full w-full object-cover" />
        ) : <div className="absolute inset-0 bg-secondary" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="container-x relative flex h-full flex-col justify-end pb-12 text-background">
          <p className="text-xs uppercase tracking-[0.3em] opacity-80">Collection</p>
          <h1 className="mt-3 text-4xl md:text-6xl">{collection.name}</h1>
          {collection.description && <p className="mt-3 max-w-2xl text-sm opacity-90">{collection.description}</p>}
        </div>
      </section>
      <section className="container-x py-16">
        {products.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pieces in this collection yet.</p>
        ) : (
          <div className="grid gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>
    </div>
  );
}
