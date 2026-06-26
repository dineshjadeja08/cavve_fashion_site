import { supabase } from "@/integrations/supabase/client";

export type ReturnStatus = "requested" | "approved" | "rejected" | "received" | "completed";

export type ReturnRequest = {
  id: string;
  order_id: string;
  user_id: string;
  reason: string;
  status: ReturnStatus;
  tracking_number: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ReturnRequestItem = {
  id: string;
  return_request_id: string;
  order_item_id: string;
  quantity: number;
  reason: string | null;
  created_at: string;
};

export async function listMyReturns(): Promise<ReturnRequest[]> {
  const { data, error } = await supabase.from("return_requests").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ReturnRequest[];
}

export async function createReturnRequest(input: {
  order_id: string;
  reason: string;
  items: { order_item_id: string; quantity: number; reason?: string }[];
}): Promise<ReturnRequest> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in required");
  const { data: req, error } = await supabase
    .from("return_requests")
    .insert({ order_id: input.order_id, user_id: user.id, reason: input.reason })
    .select()
    .single();
  if (error) throw error;
  if (input.items.length) {
    const rows = input.items.map((it) => ({
      return_request_id: req.id,
      order_item_id: it.order_item_id,
      quantity: it.quantity,
      reason: it.reason ?? null,
    }));
    const { error: e2 } = await supabase.from("return_request_items").insert(rows);
    if (e2) throw e2;
  }
  return req as ReturnRequest;
}

export async function getReturnItems(return_request_id: string): Promise<ReturnRequestItem[]> {
  const { data, error } = await supabase.from("return_request_items").select("*").eq("return_request_id", return_request_id);
  if (error) throw error;
  return (data ?? []) as ReturnRequestItem[];
}

// admin
export async function listReturnsAdmin(status?: ReturnStatus): Promise<ReturnRequest[]> {
  let q = supabase.from("return_requests").select("*").order("created_at", { ascending: false });
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as ReturnRequest[];
}

export async function updateReturn(id: string, patch: Partial<Pick<ReturnRequest, "status" | "admin_notes" | "tracking_number">>) {
  const { error } = await supabase.from("return_requests").update(patch).eq("id", id);
  if (error) throw error;
}
