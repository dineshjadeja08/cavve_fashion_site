import { supabase } from "@/integrations/supabase/client";

export type ProductImage = { id: string; url: string; alt: string | null; sort_order: number };
export type ProductVariant = { id: string; size: string | null; color: string | null; price_cents: number | null; stock: number };
export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  short_description: string | null;
  price_cents: number;
  compare_at_cents: number | null;
  currency: string;
  collection_id: string | null;
  material: string | null;
  care: string | null;
  is_active: boolean;
  is_featured: boolean;
  tags: string[];
  product_images: ProductImage[];
  product_variants?: ProductVariant[];
};

const baseSelect = "*, product_images(id,url,alt,sort_order)";
const fullSelect = `${baseSelect}, product_variants(id,size,color,price_cents,stock,is_active)`;

export async function listProducts(opts?: {
  collectionSlug?: string;
  featured?: boolean;
  search?: string;
  limit?: number;
  tagSlug?: string;
}): Promise<Product[]> {
  let query = supabase.from("products").select(baseSelect).eq("is_active", true).order("created_at", { ascending: false });
  if (opts?.featured) query = query.eq("is_featured", true);
  if (opts?.search) query = query.ilike("name", `%${opts.search}%`);
  if (opts?.limit) query = query.limit(opts.limit);
  if (opts?.collectionSlug) {
    const { data: c } = await supabase.from("collections").select("id").eq("slug", opts.collectionSlug).maybeSingle();
    if (!c) return [];
    query = query.eq("collection_id", c.id);
  }
  if (opts?.tagSlug) {
    const { data: tag } = await supabase.from("product_tags").select("id").eq("slug", opts.tagSlug).maybeSingle();
    if (!tag) return [];
    const { data: map } = await supabase.from("product_tag_map").select("product_id").eq("tag_id", tag.id);
    const ids = (map ?? []).map((m) => m.product_id);
    if (ids.length === 0) return [];
    query = query.in("id", ids);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as Product[];
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const { data, error } = await supabase.from("products").select(fullSelect).eq("slug", slug).maybeSingle();
  if (error) throw error;
  return (data as unknown as Product) ?? null;
}

export async function listAllProductsAdmin(): Promise<Product[]> {
  const { data, error } = await supabase.from("products").select(baseSelect).order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as Product[];
}

export async function upsertProduct(p: Partial<Product> & { name: string; slug: string; price_cents: number }) {
  const { product_images, product_variants, ...rest } = p as Product;
  const payload = { ...rest, tags: rest.tags ?? [] };
  const { data, error } = await supabase.from("products").upsert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function deleteProduct(id: string) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}

export async function addProductImage(product_id: string, url: string, alt?: string, sort_order = 0) {
  const { error } = await supabase.from("product_images").insert({ product_id, url, alt, sort_order });
  if (error) throw error;
}

export async function deleteProductImage(id: string) {
  const { error } = await supabase.from("product_images").delete().eq("id", id);
  if (error) throw error;
}
