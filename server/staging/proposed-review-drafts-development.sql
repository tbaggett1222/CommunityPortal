-- Proposed migration: apply only after explicit development database approval.
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'communityportal_dev' THEN RAISE EXCEPTION 'Wrong database'; END IF;
END $$;
CREATE TABLE public.communityportal_dev_review_drafts (
 tenant_id text NOT NULL CHECK (tenant_id='communityportal-dev-test'),
 mode text NOT NULL CHECK (mode IN ('single','comparison')),
 source_digest text NOT NULL CHECK (source_digest ~ '^[a-f0-9]{64}$'),
 claim_id uuid NOT NULL,
 state text NOT NULL CHECK (state IN ('running','verified','failed')),
 result jsonb,
 created_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 PRIMARY KEY (tenant_id,mode,source_digest),
 CHECK ((state='running' AND result IS NULL AND finished_at IS NULL)
 OR (state='failed' AND result IS NULL AND finished_at IS NOT NULL)
 OR (state='verified' AND jsonb_typeof(result)='object' AND result IS NOT NULL AND finished_at IS NOT NULL))
);
CREATE UNIQUE INDEX communityportal_dev_review_one_running ON public.communityportal_dev_review_drafts (tenant_id) WHERE state='running';
ALTER TABLE public.communityportal_dev_review_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_dev_review_drafts FORCE ROW LEVEL SECURITY;
CREATE POLICY communityportal_dev_review_scope ON public.communityportal_dev_review_drafts
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_dev_review_drafts FROM PUBLIC;
GRANT SELECT, INSERT ON public.communityportal_dev_review_drafts TO communityportal_dev_document_runtime;
GRANT UPDATE (state,result,finished_at) ON public.communityportal_dev_review_drafts TO communityportal_dev_document_runtime;
COMMIT;
