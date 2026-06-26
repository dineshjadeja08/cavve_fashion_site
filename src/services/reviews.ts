import { supabase } from "@/integrations/supabase/client";

export type ReviewStatus = "pending" | "approved" | "rejected";

export type ProductReview = {
  id: string;
  product_id: string;
  user_id: string;
  order_id: string | null;
  rating: number;
  title: string | null;
  body: string | null;
  images: string[];
  verified_purchase: boolean;
  helpful_count: number;
  status: ReviewStatus;
  admin_response: string | null;
  created_at: string;
  updated_at: string;
};

export async function listApprovedReviewsForProduct(productId: string): Promise<ProductReview[]> {
  const { data, error } = await supabase
    .from("product_reviews")
    .select("*")
    .eq("product_id", productId)
    .eq("status", "approved")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ProductReview[];
}

export async function getProductRatingSummary(productId: string): Promise<{ avg: number; count: number }> {
  const { data, error } = await supabase
    .from("product_reviews")
    .select("rating")
    .eq("product_id", productId)
    .eq("status", "approved");
  if (error) throw error;
  const rows = data ?? [];
  if (rows.length === 0) return { avg: 0, count: 0 };
  const avg = rows.reduce((s, r) => s + (r.rating ?? 0), 0) / rows.length;
  return { avg, count: rows.length };
}

export type ReviewInput = {
  product_id: string;
  rating: number;
  title?: string;
  body?: string;
  images?: string[];
  order_id?: string;
};

export async function submitReview(input: ReviewInput) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in required");
  const { data, error } = await supabase
    .from("product_reviews")
    .upsert({
      product_id: input.product_id,
      user_id: user.id,
      rating: input.rating,
      title: input.title ?? null,
      body: input.body ?? null,
      images: input.images ?? [],
      order_id: input.order_id ?? null,
      status: "pending",
    }, { onConflict: "product_id,user_id" })
    .select()
    .single();
  if (error) throw error;
  return data as ProductReview;
}

export async function deleteOwnReview(id: string) {
  const { error } = await supabase.from("product_reviews").delete().eq("id", id);
  if (error) throw error;
}

export async function toggleHelpful(reviewId: string): Promise<"added" | "removed"> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in required");
  const { data: existing } = await supabase
    .from("review_helpful_votes")
    .select("review_id")
    .eq("review_id", reviewId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (existing) {
    const { error } = await supabase.from("review_helpful_votes").delete().eq("review_id", reviewId).eq("user_id", user.id);
    if (error) throw error;
    return "removed";
  }
  const { error } = await supabase.from("review_helpful_votes").insert({ review_id: reviewId, user_id: user.id });
  if (error) throw error;
  return "added";
}

// admin
export async function listReviewsAdmin(status?: ReviewStatus): Promise<ProductReview[]> {
  let q = supabase.from("product_reviews").select("*").order("created_at", { ascending: false });
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as ProductReview[];
}

export async function setReviewStatus(id: string, status: ReviewStatus, admin_response?: string) {
  const patch: Partial<ProductReview> = { status };
  if (typeof admin_response === "string") patch.admin_response = admin_response;
  const { error } = await supabase.from("product_reviews").update(patch).eq("id", id);
  if (error) throw error;
}
