import { supabase } from "@/integrations/supabase/client";

export type WishItem = {
  id: string;
  product_id: string;
  products: {
    id: string; slug: string; name: string; price_cents: number; currency: string;
    product_images: { url: string; sort_order: number }[];
  } | null;
};

export async function getWishlist(userId: string): Promise<WishItem[]> {
  const { data, error } = await supabase
    .from("wishlist_items")
    .select("*, products(id,slug,name,price_cents,currency,product_images(url,sort_order))")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as WishItem[];
}

export async function toggleWishlist(userId: string, product_id: string) {
  const existing = await supabase.from("wishlist_items").select("id").eq("user_id", userId).eq("product_id", product_id).maybeSingle();
  if (existing.data) {
    await supabase.from("wishlist_items").delete().eq("id", existing.data.id);
    return false;
  }
  await supabase.from("wishlist_items").insert({ user_id: userId, product_id });
  return true;
}

export async function isInWishlist(userId: string, product_id: string) {
  const { data } = await supabase.from("wishlist_items").select("id").eq("user_id", userId).eq("product_id", product_id).maybeSingle();
  return !!data;
}
