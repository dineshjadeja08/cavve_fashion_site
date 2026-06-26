import { supabase } from "@/integrations/supabase/client";

export type Address = {
  full_name: string; phone: string;
  line1: string; line2?: string;
  city: string; state: string; postal_code: string; country: string;
};

export type OrderItemRow = {
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_label: string | null;
  unit_price_cents: number;
  quantity: number;
  image_url: string | null;
};

export async function createOrder(input: {
  user_id: string;
  items: OrderItemRow[];
  subtotal_cents: number;
  discount_cents: number;
  shipping_cents: number;
  tax_cents: number;
  total_cents: number;
  shipping_address: Address;
  coupon_code?: string | null;
}) {
  const { data: order, error } = await supabase.from("orders").insert({
    user_id: input.user_id,
    subtotal_cents: input.subtotal_cents,
    discount_cents: input.discount_cents,
    shipping_cents: input.shipping_cents,
    tax_cents: input.tax_cents,
    total_cents: input.total_cents,
    shipping_address: input.shipping_address as never,
    coupon_code: input.coupon_code ?? null,
  }).select().single();
  if (error) throw error;

  const items = input.items.map((i) => ({ ...i, order_id: order.id }));
  const { error: e2 } = await supabase.from("order_items").insert(items);
  if (e2) throw e2;

  return order;
}

export async function listMyOrders(userId: string) {
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function listAllOrdersAdmin() {
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function updateOrderStatus(id: string, status: string) {
  const { error } = await supabase.from("orders").update({ status: status as never }).eq("id", id);
  if (error) throw error;
}
