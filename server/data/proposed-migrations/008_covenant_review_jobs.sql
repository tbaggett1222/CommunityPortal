-- Proposed migration. Apply only to an approved tenant database after role and backup review.
CREATE TABLE public.communityportal_review_jobs (
  tenant_id text NOT NULL,
  job_id uuid NOT NULL,
  actor_id text NOT NULL CHECK (length(actor_id) BETWEEN 1 AND 200),
  approved_providers jsonb NOT NULL CHECK (jsonb_typeof(approved_providers) = 'array' AND jsonb_array_length(approved_providers) BETWEEN 1 AND 4),
  source_digest text NOT NULL CHECK (source_digest ~ '^[a-f0-9]{64}$'),
  settings_version integer NOT NULL CHECK (settings_version > 0),
  state text NOT NULL CHECK (state IN ('queued','running','completed','incomplete','failed')),
  claim_id uuid,
  draft_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  PRIMARY KEY (tenant_id, job_id),
  CHECK ((state = 'queued' AND claim_id IS NULL AND started_at IS NULL AND finished_at IS NULL)
      OR (state = 'running' AND claim_id IS NOT NULL AND started_at IS NOT NULL AND finished_at IS NULL)
      OR (state IN ('completed','incomplete','failed') AND claim_id IS NOT NULL AND started_at IS NOT NULL AND finished_at IS NOT NULL)),
  CHECK ((state IN ('completed','incomplete') AND draft_id IS NOT NULL) OR (state IN ('queued','running','failed') AND draft_id IS NULL))
);
CREATE UNIQUE INDEX communityportal_review_one_active ON public.communityportal_review_jobs (tenant_id)
  WHERE state IN ('queued','running');
ALTER TABLE public.communityportal_review_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_review_jobs FORCE ROW LEVEL SECURITY;
CREATE POLICY communityportal_review_tenant_scope ON public.communityportal_review_jobs
  USING (tenant_id = nullif(current_setting('portal.tenant_id', true), ''))
  WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id', true), ''));
REVOKE ALL ON public.communityportal_review_jobs FROM PUBLIC;
-- Grant only SELECT/INSERT/UPDATE to the approved restricted runtime role during provisioning.
-- No automatic replay of a running job after a worker failure: see operations guide.
