import { supabase } from "@/integrations/supabase/client";

export type ShippingZone = {
  id: string;
  name: string;
  countries: string[];
  postal_prefixes: string[];
  is_active: boolean;
};

export type ShippingMethod = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  estimated_days_min: number | null;
  estimated_days_max: number | null;
  is_active: boolean;
  sort_order: number;
};

export type ShippingRate = {
  id: string;
  zone_id: string;
  method_id: string;
  price_cents: number;
  free_threshold_cents: number | null;
  min_subtotal_cents: number;
  max_subtotal_cents: number | null;
  is_active: boolean;
};

export type ShippingQuote = {
  method: ShippingMethod;
  zone: ShippingZone;
  rate: ShippingRate;
  price_cents: number;
  is_free: boolean;
};

export async function listShippingZones(): Promise<ShippingZone[]> {
  const { data, error } = await supabase.from("shipping_zones").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as ShippingZone[];
}

export async function listShippingMethods(): Promise<ShippingMethod[]> {
  const { data, error } = await supabase.from("shipping_methods").select("*").order("sort_order");
  if (error) throw error;
  return (data ?? []) as ShippingMethod[];
}

export async function listShippingRates(): Promise<ShippingRate[]> {
  const { data, error } = await supabase.from("shipping_rates").select("*");
  if (error) throw error;
  return (data ?? []) as ShippingRate[];
}

function zoneMatches(zone: ShippingZone, country: string, postal: string): boolean {
  if (!zone.is_active) return false;
  if (zone.countries.length && !zone.countries.includes(country.toUpperCase())) return false;
  if (zone.postal_prefixes.length && !zone.postal_prefixes.some((p) => postal.startsWith(p))) return false;
  return true;
}

export async function quoteShipping(params: {
  country: string;
  postal_code: string;
  subtotal_cents: number;
}): Promise<ShippingQuote[]> {
  const [zones, methods, rates] = await Promise.all([
    listShippingZones(),
    listShippingMethods(),
    listShippingRates(),
  ]);
  const zone = zones.find((z) => zoneMatches(z, params.country, params.postal_code));
  if (!zone) return [];
  const out: ShippingQuote[] = [];
  for (const m of methods.filter((x) => x.is_active)) {
    const rate = rates.find((r) => r.is_active && r.zone_id === zone.id && r.method_id === m.id);
    if (!rate) continue;
    if (params.subtotal_cents < rate.min_subtotal_cents) continue;
    if (rate.max_subtotal_cents !== null && params.subtotal_cents > rate.max_subtotal_cents) continue;
    const is_free = rate.free_threshold_cents !== null && params.subtotal_cents >= rate.free_threshold_cents;
    out.push({
      method: m,
      zone,
      rate,
      price_cents: is_free ? 0 : rate.price_cents,
      is_free,
    });
  }
  return out;
}

// admin
export async function upsertShippingZone(z: Partial<ShippingZone> & { name: string }) {
  const { data, error } = await supabase.from("shipping_zones").upsert(z).select().single();
  if (error) throw error;
  return data;
}
export async function deleteShippingZone(id: string) {
  const { error } = await supabase.from("shipping_zones").delete().eq("id", id);
  if (error) throw error;
}
export async function upsertShippingMethod(m: Partial<ShippingMethod> & { code: string; name: string }) {
  const { data, error } = await supabase.from("shipping_methods").upsert(m).select().single();
  if (error) throw error;
  return data;
}
export async function deleteShippingMethod(id: string) {
  const { error } = await supabase.from("shipping_methods").delete().eq("id", id);
  if (error) throw error;
}
export async function upsertShippingRate(r: Partial<ShippingRate> & { zone_id: string; method_id: string; price_cents: number }) {
  const { data, error } = await supabase.from("shipping_rates").upsert(r, { onConflict: "zone_id,method_id" }).select().single();
  if (error) throw error;
  return data;
}
export async function deleteShippingRate(id: string) {
  const { error } = await supabase.from("shipping_rates").delete().eq("id", id);
  if (error) throw error;
}
