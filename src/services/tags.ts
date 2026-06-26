import { supabase } from "@/integrations/supabase/client";

export type ProductTag = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  created_at: string;
};

export async function listTags(): Promise<ProductTag[]> {
  const { data, error } = await supabase.from("product_tags").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as ProductTag[];
}

export async function upsertTag(t: Partial<ProductTag> & { slug: string; name: string }) {
  const { data, error } = await supabase.from("product_tags").upsert(t, { onConflict: "slug" }).select().single();
  if (error) throw error;
  return data as ProductTag;
}

export async function deleteTag(id: string) {
  const { error } = await supabase.from("product_tags").delete().eq("id", id);
  if (error) throw error;
}

export async function listTagsForProduct(product_id: string): Promise<ProductTag[]> {
  const { data, error } = await supabase
    .from("product_tag_map")
    .select("product_tags(*)")
    .eq("product_id", product_id);
  if (error) throw error;
  return ((data ?? []).map((r) => (r as { product_tags: ProductTag }).product_tags).filter(Boolean)) as ProductTag[];
}

export async function setProductTags(product_id: string, tag_ids: string[]) {
  const { error: delErr } = await supabase.from("product_tag_map").delete().eq("product_id", product_id);
  if (delErr) throw delErr;
  if (tag_ids.length === 0) return;
  const rows = tag_ids.map((tag_id) => ({ product_id, tag_id }));
  const { error } = await supabase.from("product_tag_map").insert(rows);
  if (error) throw error;
}

export async function listProductIdsByTag(tag_slug: string): Promise<string[]> {
  const { data: tag, error: tagErr } = await supabase.from("product_tags").select("id").eq("slug", tag_slug).maybeSingle();
  if (tagErr) throw tagErr;
  if (!tag) return [];
  const { data, error } = await supabase.from("product_tag_map").select("product_id").eq("tag_id", tag.id);
  if (error) throw error;
  return (data ?? []).map((r) => r.product_id);
}
