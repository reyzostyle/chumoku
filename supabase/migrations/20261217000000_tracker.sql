-- The tracker: every account a creator runs on YouTube, TikTok, Instagram and
-- X, read from public pages by handle. Written by the `tracker` function with
-- the service role; a signed-in client only reads its own rows.

CREATE TABLE IF NOT EXISTS public.tracked_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  network text NOT NULL CHECK (network IN ('youtube', 'tiktok', 'instagram', 'x')),
  handle text NOT NULL,
  brand text NOT NULL,            -- accounts of one person or brand share it
  name text,
  avatar text,
  followers bigint,
  problem text,                   -- 'private', 'not_found', or null
  synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, network, handle)
);

CREATE TABLE IF NOT EXISTS public.tracked_posts (
  account_id uuid NOT NULL REFERENCES public.tracked_accounts(id) ON DELETE CASCADE,
  post_id text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  network text NOT NULL,
  kind text NOT NULL,
  title text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  thumb text,
  duration real,
  published_at timestamptz NOT NULL,
  views bigint,
  likes bigint,
  comments bigint,
  history jsonb NOT NULL DEFAULT '[]',   -- [[read at, views], ...], only when it moved
  watched jsonb,
  watch_failed boolean NOT NULL DEFAULT false,
  PRIMARY KEY (account_id, post_id)
);
CREATE INDEX IF NOT EXISTS tracked_posts_user ON public.tracked_posts (user_id, published_at DESC);

-- One row a day per account. Followers cannot be read back later, so this is
-- the part that is worth having started early.
CREATE TABLE IF NOT EXISTS public.tracked_days (
  account_id uuid NOT NULL REFERENCES public.tracked_accounts(id) ON DELETE CASCADE,
  day date NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  followers bigint,
  views bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, day)
);

CREATE TABLE IF NOT EXISTS public.tracker_rules (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  brand text NOT NULL,
  rules jsonb NOT NULL DEFAULT '[]',
  written_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, brand)
);

ALTER TABLE public.tracked_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracked_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracked_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracker_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read own tracked accounts" ON public.tracked_accounts;
CREATE POLICY "Read own tracked accounts" ON public.tracked_accounts FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Read own tracked posts" ON public.tracked_posts;
CREATE POLICY "Read own tracked posts" ON public.tracked_posts FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Read own tracked days" ON public.tracked_days;
CREATE POLICY "Read own tracked days" ON public.tracked_days FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Read own tracker rules" ON public.tracker_rules;
CREATE POLICY "Read own tracker rules" ON public.tracker_rules FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Hourly, off the same secret the other jobs use; each account is read every
-- three hours (see STALE_MS in the function).
SELECT cron.schedule('tracker', '23 * * * *',
  (SELECT replace(command, 'sync-retention', 'tracker') FROM cron.job WHERE command LIKE '%sync-retention%' LIMIT 1))
WHERE EXISTS (SELECT 1 FROM cron.job WHERE command LIKE '%sync-retention%');
