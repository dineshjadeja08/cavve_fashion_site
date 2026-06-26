import { supabase } from "@/integrations/supabase/client";

export type AuditLog = {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type AuditLogFilter = {
  actorId?: string;
  entityType?: string;
  entityId?: string;
  action?: string;
  from?: string;
  to?: string;
  limit?: number;
};

export async function listAuditLogs(f: AuditLogFilter = {}): Promise<AuditLog[]> {
  let q = supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(f.limit ?? 100);
  if (f.actorId) q = q.eq("actor_id", f.actorId);
  if (f.entityType) q = q.eq("entity_type", f.entityType);
  if (f.entityId) q = q.eq("entity_id", f.entityId);
  if (f.action) q = q.eq("action", f.action);
  if (f.from) q = q.gte("created_at", f.from);
  if (f.to) q = q.lte("created_at", f.to);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as AuditLog[];
}
