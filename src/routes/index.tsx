import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { listProducts } from "@/services/products";
import { listCollections } from "@/services/collections";
import { ProductCard } from "@/components/shop/ProductCard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CAVVE — Premium Fashion" },
      { name: "description", content: "Refined essentials, considered design — for the modern wardrobe." },
      { property: "og:title", content: "CAVVE — Premium Fashion" },
      { property: "og:description", content: "Refined essentials, considered design — for the modern wardrobe." },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { data: featured = [] } = useQuery({ queryKey: ["products", "featured"], queryFn: () => listProducts({ featured: true, limit: 8 }) });
  const { data: newArrivals = [] } = useQuery({ queryKey: ["products", "new"], queryFn: () => listProducts({ limit: 8 }) });
  const { data: collections = [] } = useQuery({ queryKey: ["collections", "all"], queryFn: () => listCollections() });

  return (
    <div>
      {/* Hero */}
      <section className="relative h-[80vh] min-h-[520px] w-full overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=2000&q=80&auto=format&fit=crop"
          alt="CAVVE Atelier"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        <div className="container-x relative flex h-full flex-col justify-end pb-16 text-background">
          <p className="text-xs uppercase tracking-[0.3em] opacity-80">Autumn / Winter</p>
          <h1 className="mt-4 max-w-2xl text-5xl leading-[1.05] md:text-7xl">A new chapter in quiet luxury.</h1>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/shop" className="inline-flex items-center gap-2 bg-background px-6 py-3 text-xs uppercase tracking-[0.18em] text-foreground hover:bg-accent">Shop the edit <ArrowRight className="h-3.5 w-3.5" /></Link>
            <Link to="/collections" className="inline-flex items-center gap-2 border border-background/60 px-6 py-3 text-xs uppercase tracking-[0.18em] hover:bg-background/10">Collections</Link>
          </div>
        </div>
      </section>

      {/* Editorial strip */}
      <section className="container-x py-20 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">The CAVVE Atelier</p>
        <h2 className="mx-auto mt-4 max-w-3xl text-3xl md:text-4xl">Garments designed to outlast the season — cut from natural fibres in small batches.</h2>
      </section>

      {/* Collections */}
      {collections.length > 0 && (
        <section className="container-x pb-20">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="text-2xl md:text-3xl">Collections</h2>
            <Link to="/collections" className="text-xs uppercase tracking-[0.18em] border-b border-foreground pb-0.5">View all</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {collections.slice(0, 3).map((c) => (
              <Link key={c.id} to="/collections/$slug" params={{ slug: c.slug }} className="group relative aspect-[4/5] overflow-hidden bg-secondary">
                {c.image_url ? (
                  <img src={c.image_url} alt={c.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" />
                ) : (
                  <div className="grid h-full place-items-center font-display text-3xl">{c.name}</div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-6 text-background">
                  <h3 className="font-display text-2xl">{c.name}</h3>
                  {c.description && <p className="mt-1 text-xs opacity-80 line-clamp-2">{c.description}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured */}
      {featured.length > 0 && (
        <section className="container-x pb-20">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="text-2xl md:text-3xl">Featured</h2>
            <Link to="/shop" className="text-xs uppercase tracking-[0.18em] border-b border-foreground pb-0.5">Shop all</Link>
          </div>
          <div className="grid gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {/* New arrivals */}
      <section className="container-x pb-24">
        <div className="mb-8 flex items-end justify-between">
          <h2 className="text-2xl md:text-3xl">New arrivals</h2>
          <Link to="/shop" className="text-xs uppercase tracking-[0.18em] border-b border-foreground pb-0.5">Discover</Link>
        </div>
        {newArrivals.length === 0 ? (
          <p className="text-sm text-muted-foreground">No products yet — head to the admin to add your first piece.</p>
        ) : (
          <div className="grid gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {newArrivals.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>
    </div>
  );
}
