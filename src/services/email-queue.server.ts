// Server-only email queue service. Use from createServerFn handlers.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type EmailStatus = "pending" | "sending" | "sent" | "failed";

export type QueuedEmail = {
  id: string;
  to_email: string;
  from_email: string | null;
  subject: string;
  template: string;
  payload: Record<string, unknown>;
  status: EmailStatus;
  attempts: number;
  last_error: string | null;
  scheduled_at: string;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
};

export type EnqueueEmailInput = {
  to: string;
  subject: string;
  template: string;
  payload?: Record<string, unknown>;
  from?: string;
  scheduledAt?: Date;
};

export async function enqueueEmail(input: EnqueueEmailInput): Promise<QueuedEmail> {
  const { data, error } = await supabaseAdmin
    .from("email_queue")
    .insert({
      to_email: input.to,
      from_email: input.from ?? null,
      subject: input.subject,
      template: input.template,
      payload: (input.payload ?? {}) as never,
      scheduled_at: (input.scheduledAt ?? new Date()).toISOString(),
    })
    .select()
    .single();
  if (error) throw error;
  return data as QueuedEmail;
}

export async function claimPendingEmails(limit = 25): Promise<QueuedEmail[]> {
  const { data: rows, error } = await supabaseAdmin
    .from("email_queue")
    .select("*")
    .eq("status", "pending")
    .lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(limit);
  if (error) throw error;
  const ids = (rows ?? []).map((r) => r.id);
  if (ids.length === 0) return [];
  const { error: upErr } = await supabaseAdmin
    .from("email_queue")
    .update({ status: "sending", attempts: undefined as never })
    .in("id", ids);
  if (upErr) throw upErr;
  return (rows ?? []) as QueuedEmail[];
}

export async function markEmailSent(id: string) {
  const { error } = await supabaseAdmin
    .from("email_queue")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function markEmailFailed(id: string, attempts: number, errorMsg: string) {
  const { error } = await supabaseAdmin
    .from("email_queue")
    .update({ status: "failed", last_error: errorMsg, attempts })
    .eq("id", id);
  if (error) throw error;
}
