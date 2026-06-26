import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AuditInput = {
  action: string;
  entity_type: string;
  entity_id?: string | null;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
};

export const recordAuditLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: AuditInput) => d)
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ip = (() => {
      try { return getRequestIP({ xForwardedFor: true }) ?? null; } catch { return null; }
    })();
    const ua = (() => { try { return getRequestHeader("user-agent") ?? null; } catch { return null; } })();
    const email = (claims as { email?: string } | null)?.email ?? null;
    const { error } = await supabaseAdmin.from("audit_logs").insert({
      actor_id: userId,
      actor_email: email,
      action: data.action,
      entity_type: data.entity_type,
      entity_id: data.entity_id ?? null,
      before: (data.before ?? null) as never,
      after: (data.after ?? null) as never,
      metadata: (data.metadata ?? {}) as never,
      ip,
      user_agent: ua,
    });
    if (error) throw error;
    return { ok: true };
  });
