// Server-only rate limiting service. Import from server functions only.
// Backed by the public.rate_limit_events table + check_rate_limit() RPC.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type RateLimitAction =
  | "auth.login"
  | "auth.password_reset"
  | "auth.signup"
  | "admin.action"
  | "coupon.redeem"
  | "review.submit"
  | "checkout.place_order";

export type RateLimitPolicy = {
  maxAttempts: number;
  windowSeconds: number;
};

// Centralized defaults — tune here, not at call sites.
export const RATE_LIMIT_POLICIES: Record<RateLimitAction, RateLimitPolicy> = {
  "auth.login":           { maxAttempts: 5,  windowSeconds: 15 * 60 },
  "auth.password_reset":  { maxAttempts: 3,  windowSeconds: 60 * 60 },
  "auth.signup":          { maxAttempts: 5,  windowSeconds: 60 * 60 },
  "admin.action":         { maxAttempts: 60, windowSeconds: 60 },
  "coupon.redeem":        { maxAttempts: 10, windowSeconds: 10 * 60 },
  "review.submit":        { maxAttempts: 5,  windowSeconds: 60 * 60 },
  "checkout.place_order": { maxAttempts: 10, windowSeconds: 10 * 60 },
};

export type RateLimitResult = {
  allowed: boolean;
  attempts: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: string;
};

export type CheckRateLimitInput = {
  action: RateLimitAction;
  /** Stable identifier: userId, email, ip, or `${ip}:${email}`. Required. */
  identifier: string;
  userId?: string | null;
  metadata?: Record<string, unknown>;
  /** Override default policy for this call. */
  policy?: Partial<RateLimitPolicy>;
};

export async function checkRateLimit(input: CheckRateLimitInput): Promise<RateLimitResult> {
  const base = RATE_LIMIT_POLICIES[input.action];
  const maxAttempts = input.policy?.maxAttempts ?? base.maxAttempts;
  const windowSeconds = input.policy?.windowSeconds ?? base.windowSeconds;

  const identifier = input.identifier.trim().toLowerCase();
  if (!identifier) throw new Error("rate-limit: identifier required");

  const { data, error } = await supabaseAdmin.rpc("check_rate_limit", {
    _action: input.action,
    _identifier: identifier,
    _max_attempts: maxAttempts,
    _window_seconds: windowSeconds,
    _user_id: (input.userId ?? undefined) as never,
    _metadata: (input.metadata ?? {}) as never,
  });

  if (error) throw new Error(`rate-limit check failed: ${error.message}`);

  const row = Array.isArray(data) ? data[0] : data;
  return {
    allowed: !!row?.allowed,
    attempts: Number(row?.attempts ?? 0),
    remaining: Number(row?.remaining ?? 0),
    retryAfterSeconds: Number(row?.retry_after_seconds ?? 0),
    resetAt: String(row?.reset_at ?? new Date().toISOString()),
  };
}

/**
 * Throws a structured error if the action is over the limit.
 * Use in server function handlers: `await enforceRateLimit({ action, identifier, userId })`.
 */
export async function enforceRateLimit(input: CheckRateLimitInput): Promise<RateLimitResult> {
  const result = await checkRateLimit(input);
  if (!result.allowed) {
    const err = new Error(
      `Too many ${input.action} attempts. Try again in ${result.retryAfterSeconds}s.`,
    ) as Error & { status?: number; rateLimit?: RateLimitResult };
    err.status = 429;
    err.rateLimit = result;
    throw err;
  }
  return result;
}

/** Best-effort client IP from a Request (server-side only). */
export function getClientIp(request: Request): string {
  const h = request.headers;
  return (
    h.get("cf-connecting-ip") ||
    h.get("x-real-ip") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}
