import { supabase } from "@/integrations/supabase/client";

export type CartItem = {
  id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  products: {
    id: string; slug: string; name: string; price_cents: number; currency: string;
    product_images: { url: string; sort_order: number }[];
  } | null;
  product_variants: { id: string; size: string | null; color: string | null; price_cents: number | null; stock: number } | null;
};

const select = "*, products(id,slug,name,price_cents,currency,product_images(url,sort_order)), product_variants(id,size,color,price_cents,stock)";

export async function getCart(userId: string): Promise<CartItem[]> {
  const { data, error } = await supabase.from("cart_items").select(select).eq("user_id", userId).order("created_at");
  if (error) throw error;
  return (data ?? []) as unknown as CartItem[];
}

export async function addToCart(userId: string, product_id: string, variant_id: string | null, quantity = 1) {
  // Upsert: if exists increment
  const existing = await supabase.from("cart_items").select("id,quantity")
    .eq("user_id", userId).eq("product_id", product_id);
  const match = (existing.data ?? []).find((r: any) => (variant_id ? r.variant_id === variant_id : true));
  if (match) {
    const { error } = await supabase.from("cart_items").update({ quantity: match.quantity + quantity }).eq("id", match.id);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from("cart_items").insert({ user_id: userId, product_id, variant_id, quantity });
  if (error) throw error;
}

export async function updateCartItem(id: string, quantity: number) {
  if (quantity <= 0) return removeCartItem(id);
  const { error } = await supabase.from("cart_items").update({ quantity }).eq("id", id);
  if (error) throw error;
}

export async function removeCartItem(id: string) {
  const { error } = await supabase.from("cart_items").delete().eq("id", id);
  if (error) throw error;
}

export async function clearCart(userId: string) {
  const { error } = await supabase.from("cart_items").delete().eq("user_id", userId);
  if (error) throw error;
}

export function cartSubtotalCents(items: CartItem[]): number {
  return items.reduce((sum, i) => {
    const price = i.product_variants?.price_cents ?? i.products?.price_cents ?? 0;
    return sum + price * i.quantity;
  }, 0);
}
