import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { formatINR } from "@/lib/format";
import type { Product } from "@/services/products";
import { cn } from "@/lib/utils";

export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const img = [...(product.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
  return (
    <Link to="/product/$slug" params={{ slug: product.slug }} className={cn("group block", className)}>
      <div className="relative aspect-[3/4] overflow-hidden bg-secondary">
        {img ? (
          <img src={img.url} alt={img.alt ?? product.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" />
        ) : (
          <div className="flex h-full items-center justify-center text-xs uppercase tracking-widest text-muted-foreground">CAVVE</div>
        )}
        {product.compare_at_cents && product.compare_at_cents > product.price_cents && (
          <span className="absolute left-3 top-3 bg-background/90 px-2 py-0.5 text-[10px] uppercase tracking-widest">Sale</span>
        )}
      </div>
      <div className="mt-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-medium">{product.name}</h3>
          <div className="mt-0.5 flex items-baseline gap-2 text-sm">
            <span>{formatINR(product.price_cents, product.currency)}</span>
            {product.compare_at_cents && product.compare_at_cents > product.price_cents && (
              <span className="text-xs text-muted-foreground line-through">{formatINR(product.compare_at_cents, product.currency)}</span>
            )}
          </div>
        </div>
        <Heart className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
    </Link>
  );
}
