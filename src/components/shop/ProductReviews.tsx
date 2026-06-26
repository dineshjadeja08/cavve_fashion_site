import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Star, ThumbsUp } from "lucide-react";
import { z } from "zod";
import {
  listApprovedReviewsForProduct,
  getProductRatingSummary,
  submitReview,
  toggleHelpful,
} from "@/services/reviews";
import { useAuth } from "@/lib/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().max(2000).optional(),
});

function Stars({ value, onChange, size = 16 }: { value: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          className={onChange ? "cursor-pointer" : "cursor-default"}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
        >
          <Star
            style={{ width: size, height: size }}
            className={n <= value ? "fill-foreground text-foreground" : "text-muted-foreground"}
          />
        </button>
      ))}
    </div>
  );
}

export function ProductReviews({ productId }: { productId: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: reviews = [] } = useQuery({
    queryKey: ["reviews", productId],
    queryFn: () => listApprovedReviewsForProduct(productId),
  });
  const { data: summary } = useQuery({
    queryKey: ["reviews-summary", productId],
    queryFn: () => getProductRatingSummary(productId),
  });

  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = reviewSchema.safeParse({ rating, title, body });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Invalid input"); return; }
    setBusy(true);
    try {
      await submitReview({ product_id: productId, rating, title: title || undefined, body: body || undefined });
      toast.success("Review submitted — pending moderation");
      setShowForm(false); setTitle(""); setBody(""); setRating(5);
      qc.invalidateQueries({ queryKey: ["reviews", productId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit");
    } finally { setBusy(false); }
  };

  const onHelpful = async (id: string) => {
    if (!user) { toast.message("Sign in to mark helpful"); return; }
    try {
      await toggleHelpful(id);
      qc.invalidateQueries({ queryKey: ["reviews", productId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  return (
    <section className="mt-12 border-t border-border pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xs uppercase tracking-[0.18em]">Reviews</h2>
          <div className="mt-2 flex items-center gap-3">
            <Stars value={Math.round(summary?.avg ?? 0)} />
            <span className="text-sm text-muted-foreground">
              {summary?.count ? `${summary.avg.toFixed(1)} · ${summary.count} reviews` : "No reviews yet"}
            </span>
          </div>
        </div>
        {user && !showForm && (
          <Button variant="outline" onClick={() => setShowForm(true)}>Write a review</Button>
        )}
      </div>

      {showForm && (
        <form onSubmit={submit} className="mt-6 grid gap-4 border border-border p-5">
          <div>
            <Label className="text-xs">Rating</Label>
            <div className="mt-1"><Stars value={rating} onChange={setRating} size={22} /></div>
          </div>
          <div>
            <Label className="text-xs">Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="mt-1" />
          </div>
          <div>
            <Label className="text-xs">Your review</Label>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={4} className="mt-1" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit"}</Button>
            <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </form>
      )}

      <ul className="mt-8 space-y-6">
        {reviews.length === 0 && <li className="text-sm text-muted-foreground">Be the first to write a review.</li>}
        {reviews.map((r) => (
          <li key={r.id} className="border-b border-border pb-6 last:border-0">
            <div className="flex items-center gap-3">
              <Stars value={r.rating} />
              {r.verified_purchase && <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Verified</span>}
              <span className="ml-auto text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</span>
            </div>
            {r.title && <h3 className="mt-2 text-sm font-medium">{r.title}</h3>}
            {r.body && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{r.body}</p>}
            {r.admin_response && (
              <div className="mt-3 border-l-2 border-foreground/30 pl-3 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">CAVVE replied:</span> {r.admin_response}
              </div>
            )}
            <button onClick={() => onHelpful(r.id)} className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
              <ThumbsUp className="h-3 w-3" /> Helpful ({r.helpful_count})
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
