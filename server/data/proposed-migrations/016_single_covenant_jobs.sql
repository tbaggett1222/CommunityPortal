-- Proposed only. Requires 009/010. Apply to an isolated, authorized tenant database.
-- Separate queue and private draft: never writes comparison selection, jobs or publications.
CREATE TABLE public.communityportal_single_covenant_jobs (
 tenant_id text NOT NULL,
 document_id text NOT NULL,
 version_id uuid NOT NULL,
 job_id uuid NOT NULL,
 actor_id text NOT NULL CHECK (length(actor_id) BETWEEN 1 AND 200),
 sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
 policy_version integer NOT NULL CHECK (policy_version > 0),
 settings_version integer NOT NULL CHECK (settings_version > 0),
 approved_providers jsonb NOT NULL CHECK (jsonb_typeof(approved_providers)='array'),
 state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','running','completed','incomplete','failed')),
 claim_id uuid,
 draft jsonb,
 created_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 PRIMARY KEY (tenant_id,job_id),
 UNIQUE (tenant_id,document_id,version_id),
 FOREIGN KEY (tenant_id,document_id,version_id)
 REFERENCES public.communityportal_document_versions (tenant_id,document_id,version_id),
 CHECK ((state='queued' AND claim_id IS NULL AND draft IS NULL AND finished_at IS NULL)
 OR (state='running' AND claim_id IS NOT NULL AND draft IS NULL AND finished_at IS NULL)
 OR (state='failed' AND claim_id IS NOT NULL AND draft IS NULL AND finished_at IS NOT NULL)
 OR (state IN ('completed','incomplete') AND claim_id IS NOT NULL AND draft IS NOT NULL AND finished_at IS NOT NULL))
);
CREATE INDEX communityportal_single_covenant_queue ON public.communityportal_single_covenant_jobs (tenant_id,created_at,job_id) WHERE state='queued';
CREATE UNIQUE INDEX communityportal_single_covenant_running ON public.communityportal_single_covenant_jobs (tenant_id) WHERE state='running';
ALTER TABLE public.communityportal_single_covenant_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_single_covenant_jobs FORCE ROW LEVEL SECURITY;
CREATE POLICY communityportal_single_covenant_scope ON public.communityportal_single_covenant_jobs
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_single_covenant_jobs FROM PUBLIC;
-- No grants, no schedule, no automatic provider execution enabled by this DDL.

CREATE TABLE public.communityportal_single_covenant_policy (
 tenant_id text PRIMARY KEY,
 version integer NOT NULL CHECK (version>0),
 enabled boolean NOT NULL,
 actor_id text NOT NULL CHECK (length(actor_id) BETWEEN 1 AND 200),
 approved_providers jsonb NOT NULL CHECK (jsonb_typeof(approved_providers)='array'),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.communityportal_single_covenant_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_single_covenant_policy FORCE ROW LEVEL SECURITY;
CREATE POLICY communityportal_single_covenant_policy_scope ON public.communityportal_single_covenant_policy
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_single_covenant_policy FROM PUBLIC;
-- No policy seeded. Missing policy means automatic review disabled.
