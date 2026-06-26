import { supabase } from "@/integrations/supabase/client";

export type Coupon = {
  id: string;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  min_subtotal_cents: number;
  max_uses: number | null;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
};

export async function listCouponsAdmin(): Promise<Coupon[]> {
  const { data, error } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Coupon[];
}

export async function upsertCoupon(c: Partial<Coupon> & { code: string; discount_type: "percent" | "fixed"; discount_value: number }) {
  const { data, error } = await supabase.from("coupons").upsert(c).select().single();
  if (error) throw error;
  return data;
}

export async function deleteCoupon(id: string) {
  const { error } = await supabase.from("coupons").delete().eq("id", id);
  if (error) throw error;
}

export async function applyCoupon(code: string, subtotal_cents: number): Promise<{ coupon: Coupon; discount_cents: number } | { error: string }> {
  const { data, error } = await supabase.from("coupons").select("*").eq("code", code.trim().toUpperCase()).maybeSingle();
  if (error || !data) return { error: "Invalid code" };
  const c = data as Coupon;
  if (!c.is_active) return { error: "Coupon inactive" };
  const now = Date.now();
  if (c.starts_at && new Date(c.starts_at).getTime() > now) return { error: "Not yet active" };
  if (c.expires_at && new Date(c.expires_at).getTime() < now) return { error: "Expired" };
  if (c.max_uses && c.used_count >= c.max_uses) return { error: "Usage limit reached" };
  if (subtotal_cents < c.min_subtotal_cents) return { error: "Subtotal too low" };
  const discount_cents = c.discount_type === "percent"
    ? Math.round((subtotal_cents * c.discount_value) / 100)
    : Math.min(c.discount_value * 100, subtotal_cents);
  return { coupon: c, discount_cents };
}
