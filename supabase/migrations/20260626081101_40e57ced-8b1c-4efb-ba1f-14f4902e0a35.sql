
CREATE TABLE public.rate_limit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL,
  identifier text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.rate_limit_events TO service_role;

ALTER TABLE public.rate_limit_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rate_limit_events service role only"
  ON public.rate_limit_events FOR ALL
  TO service_role
  USING (true) WITH CHECK (true);

CREATE INDEX idx_rate_limit_lookup
  ON public.rate_limit_events (action, identifier, created_at DESC);

CREATE INDEX idx_rate_limit_created_at
  ON public.rate_limit_events (created_at);

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  _action text,
  _identifier text,
  _max_attempts integer,
  _window_seconds integer,
  _user_id uuid DEFAULT NULL,
  _metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  allowed boolean,
  attempts integer,
  remaining integer,
  retry_after_seconds integer,
  reset_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _window_start timestamptz := now() - make_interval(secs => _window_seconds);
  _count integer;
  _oldest timestamptz;
BEGIN
  SELECT COUNT(*), MIN(created_at)
    INTO _count, _oldest
    FROM public.rate_limit_events
    WHERE action = _action
      AND identifier = _identifier
      AND created_at >= _window_start;

  IF _count >= _max_attempts THEN
    RETURN QUERY SELECT
      false,
      _count,
      0,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (_oldest + make_interval(secs => _window_seconds) - now())))::integer),
      _oldest + make_interval(secs => _window_seconds);
    RETURN;
  END IF;

  INSERT INTO public.rate_limit_events (action, identifier, user_id, metadata)
    VALUES (_action, _identifier, _user_id, COALESCE(_metadata, '{}'::jsonb));

  RETURN QUERY SELECT
    true,
    _count + 1,
    GREATEST(0, _max_attempts - (_count + 1)),
    0,
    now() + make_interval(secs => _window_seconds);
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(text, text, integer, integer, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, text, integer, integer, uuid, jsonb) TO service_role;
