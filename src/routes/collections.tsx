import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listCollections } from "@/services/collections";

export const Route = createFileRoute("/collections")({
  head: () => ({
    meta: [
      { title: "Collections — CAVVE" },
      { name: "description", content: "Discover the CAVVE collections — curated edits and seasonal stories." },
      { property: "og:title", content: "Collections — CAVVE" },
      { property: "og:description", content: "Discover the CAVVE collections." },
    ],
  }),
  component: CollectionsLayout,
});

function CollectionsLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname !== "/collections") return <Outlet />;
  return <CollectionsIndex />;
}

function CollectionsIndex() {
  const { data: collections = [], isLoading } = useQuery({ queryKey: ["collections-all"], queryFn: () => listCollections() });
  return (
    <div className="container-x py-12">
      <header className="mb-10 border-b border-border pb-8">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Curated</p>
        <h1 className="mt-2 text-4xl md:text-5xl">Collections</h1>
      </header>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => (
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
      )}
    </div>
  );
}
