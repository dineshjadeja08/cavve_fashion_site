import { supabase } from "@/integrations/supabase/client";

export type Collection = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_featured: boolean;
  sort_order: number;
  is_active: boolean;
};

export async function listCollections(opts?: { featuredOnly?: boolean }): Promise<Collection[]> {
  let q = supabase.from("collections").select("*").eq("is_active", true).order("sort_order").order("name");
  if (opts?.featuredOnly) q = q.eq("is_featured", true);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function listAllCollectionsAdmin(): Promise<Collection[]> {
  const { data, error } = await supabase.from("collections").select("*").order("sort_order").order("name");
  if (error) throw error;
  return data ?? [];
}

export async function getCollectionBySlug(slug: string) {
  const { data, error } = await supabase.from("collections").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertCollection(c: Partial<Collection> & { slug: string; name: string }) {
  const { data, error } = await supabase.from("collections").upsert(c).select().single();
  if (error) throw error;
  return data;
}

export async function deleteCollection(id: string) {
  const { error } = await supabase.from("collections").delete().eq("id", id);
  if (error) throw error;
}
