import { supabase } from "@/integrations/supabase/client";

export type RefundStatus = "requested" | "approved" | "rejected" | "processed";

export type RefundRequest = {
  id: string;
  order_id: string;
  user_id: string;
  reason: string;
  amount_cents: number;
  status: RefundStatus;
  admin_notes: string | null;
  processed_at: string | null;
  payment_refund_id: string | null;
  created_at: string;
  updated_at: string;
};

export async function listMyRefunds(): Promise<RefundRequest[]> {
  const { data, error } = await supabase.from("refund_requests").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as RefundRequest[];
}

export async function createRefundRequest(input: { order_id: string; reason: string; amount_cents: number }) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in required");
  const { data, error } = await supabase.from("refund_requests").insert({ ...input, user_id: user.id }).select().single();
  if (error) throw error;
  return data as RefundRequest;
}

// admin
export async function listRefundsAdmin(status?: RefundStatus): Promise<RefundRequest[]> {
  let q = supabase.from("refund_requests").select("*").order("created_at", { ascending: false });
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as RefundRequest[];
}

export async function updateRefund(id: string, patch: Partial<Pick<RefundRequest, "status" | "admin_notes" | "payment_refund_id" | "processed_at">>) {
  const { error } = await supabase.from("refund_requests").update(patch).eq("id", id);
  if (error) throw error;
}
