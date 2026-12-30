-- CommunityPortal: one-time development database initialization.
-- In Neon SQL Editor select PROJECT CommunityPortal, BRANCH development,
-- DATABASE communityportal_dev, and the migration owner role.
-- SQL cannot independently confirm the Neon branch. Confirm it in the UI.
-- Run the entire statement at once. It is atomic and refuses nonempty schemas.
-- No credentials, role grants, tenant data, paid API calls, or production changes.
DO $communityportal_bootstrap$
BEGIN
 IF current_database() <> 'communityportal_dev' THEN
  RAISE EXCEPTION 'Stopped: select communityportal_dev on the development branch';
 END IF;
 IF NOT has_schema_privilege(current_user,'public','CREATE') OR current_user IN
   ('communityportal_dev_runtime','communityportal_dev_identity_reader','communityportal_dev_support_runtime') THEN
  RAISE EXCEPTION 'Stopped: migration owner required';
 END IF;
 PERFORM pg_advisory_xact_lock(73174004);
 IF EXISTS (
  SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','f','S')
 ) THEN
  RAISE EXCEPTION 'Stopped: public schema is not empty; inspect existing objects before migrating';
 END IF;

-- BEGIN SOURCE: server/staging/001_ai_schema.sql
-- Reviewed development-only equivalent of the proposed AI migration. Transaction is owned by migrate.cjs.
CREATE TABLE public.communityportal_ai_settings (
  tenant_id text PRIMARY KEY,
  version integer NOT NULL CHECK (version > 0),
  settings jsonb NOT NULL CHECK (jsonb_typeof(settings) = 'object')
);
CREATE TABLE public.communityportal_ai_reports (
  tenant_id text NOT NULL,
  report_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  report jsonb NOT NULL CHECK (jsonb_typeof(report) = 'object'),
  PRIMARY KEY (tenant_id, report_id)
);
ALTER TABLE public.communityportal_ai_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_ai_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_ai_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_ai_reports FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_settings_scope ON public.communityportal_ai_settings
  USING (tenant_id = nullif(current_setting('portal.tenant_id', true), ''))
  WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id', true), ''));
CREATE POLICY tenant_reports_scope ON public.communityportal_ai_reports
  USING (tenant_id = nullif(current_setting('portal.tenant_id', true), ''))
  WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id', true), ''));
REVOKE ALL ON public.communityportal_ai_settings, public.communityportal_ai_reports FROM PUBLIC;
-- END SOURCE: server/staging/001_ai_schema.sql

-- BEGIN SOURCE: server/data/proposed-migrations/002_tenant_identity.sql
-- PROPOSED ONLY. Do not apply in an existing environment without a reviewed
-- development migration and restricted identity-reader grants.
-- No seed identities, credentials or implicit platform-owner access.
CREATE TABLE public.communityportal_tenants (
 tenant_id text PRIMARY KEY CHECK (tenant_id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$'),
 active boolean NOT NULL DEFAULT false
);
CREATE TABLE public.communityportal_memberships (
 tenant_id text NOT NULL REFERENCES public.communityportal_tenants(tenant_id),
 issuer text NOT NULL CHECK (char_length(issuer) BETWEEN 1 AND 2048),
 subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 255),
 actor_id uuid NOT NULL,
 role text NOT NULL CHECK (role IN ('resident','read_only_admin','operations_admin','full_admin')),
 active boolean NOT NULL DEFAULT false,
 PRIMARY KEY (tenant_id, issuer, subject),
 UNIQUE (tenant_id, actor_id)
);
ALTER TABLE public.communityportal_tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_tenants FORCE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_directory_scope ON public.communityportal_tenants
 USING (tenant_id = nullif(current_setting('portal.tenant_id', true), ''))
 WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id', true), ''));
CREATE POLICY tenant_membership_scope ON public.communityportal_memberships
 USING (tenant_id = nullif(current_setting('portal.tenant_id', true), ''))
 WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id', true), ''));
REVOKE ALL ON public.communityportal_tenants, public.communityportal_memberships FROM PUBLIC;
-- Explicit SELECT-only grants for a separately verified identity reader role
-- are intentionally a deployment step; no grants to the legacy JSON API.
-- END SOURCE: server/data/proposed-migrations/002_tenant_identity.sql

-- BEGIN SOURCE: server/data/proposed-migrations/003_support_persistence.sql
-- PROPOSED ONLY. Review and verify in development after 002 tenant identity.
-- Separate support settings, credentials, advisory reports and spend reservations.
CREATE TABLE public.communityportal_support_settings (
 tenant_id text PRIMARY KEY REFERENCES public.communityportal_tenants(tenant_id),
 version integer NOT NULL CHECK (version > 0),
 settings jsonb NOT NULL CHECK (jsonb_typeof(settings)='object')
);
CREATE TABLE public.communityportal_support_credentials (
 tenant_id text NOT NULL REFERENCES public.communityportal_tenants(tenant_id),
 provider text NOT NULL CHECK (provider ~ '^[a-z][a-z0-9_-]{1,39}$'),
 envelope jsonb NOT NULL CHECK (jsonb_typeof(envelope)='object'),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id,provider)
);
CREATE TABLE public.communityportal_support_reports (
 tenant_id text NOT NULL REFERENCES public.communityportal_tenants(tenant_id),
 report_id uuid NOT NULL,
 report jsonb NOT NULL CHECK (jsonb_typeof(report)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id,report_id)
);
CREATE TABLE public.communityportal_support_usage (
 tenant_id text NOT NULL REFERENCES public.communityportal_tenants(tenant_id),
 reservation_id uuid NOT NULL,
 budget_month date NOT NULL CHECK (EXTRACT(DAY FROM budget_month)=1),
 provider text NOT NULL,
 model text NOT NULL,
 billing text NOT NULL CHECK (billing IN ('byok','platform')),
 reserved_cents integer NOT NULL CHECK (reserved_cents>0),
 status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved','reported','uncertain')),
 usage jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(usage)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 finalized_at timestamptz,
 CHECK ((status='reserved' AND finalized_at IS NULL) OR (status<>'reserved' AND finalized_at IS NOT NULL)),
 PRIMARY KEY (tenant_id,reservation_id)
);
CREATE INDEX support_usage_tenant_month ON public.communityportal_support_usage (tenant_id,budget_month);
ALTER TABLE public.communityportal_support_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_support_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_support_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_support_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_support_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_support_reports FORCE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_support_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_support_usage FORCE ROW LEVEL SECURITY;
CREATE POLICY support_settings_scope ON public.communityportal_support_settings
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
CREATE POLICY support_credentials_scope ON public.communityportal_support_credentials
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
CREATE POLICY support_reports_scope ON public.communityportal_support_reports
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
CREATE POLICY support_usage_scope ON public.communityportal_support_usage
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_support_settings,public.communityportal_support_credentials,public.communityportal_support_reports,public.communityportal_support_usage FROM PUBLIC;
-- No grants or secret material; restricted roles and migration verification are deployment work.
-- END SOURCE: server/data/proposed-migrations/003_support_persistence.sql

-- BEGIN SOURCE: server/data/proposed-migrations/004_support_rate.sql
-- Proposed development-only distributed support rate limit. Apply after 002/003.
CREATE TABLE public.communityportal_support_rate (
 tenant_id text PRIMARY KEY REFERENCES public.communityportal_tenants(tenant_id),
 window_start timestamptz NOT NULL,
 request_count integer NOT NULL CHECK (request_count BETWEEN 1 AND 60)
);
ALTER TABLE public.communityportal_support_rate ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_support_rate FORCE ROW LEVEL SECURITY;
CREATE POLICY support_rate_scope ON public.communityportal_support_rate
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_support_rate FROM PUBLIC;
-- Grant only SELECT, INSERT, UPDATE to the restricted support runtime role.
-- END SOURCE: server/data/proposed-migrations/004_support_rate.sql

 -- Verify all nine expected tables have RLS enabled AND forced before completion.
 IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind='r'
    AND c.relname IN ('communityportal_ai_settings','communityportal_ai_reports','communityportal_tenants','communityportal_memberships','communityportal_support_settings','communityportal_support_credentials','communityportal_support_reports','communityportal_support_usage','communityportal_support_rate')
    AND c.relrowsecurity AND c.relforcerowsecurity) <> 9
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public'
    AND tablename IN ('communityportal_ai_settings','communityportal_ai_reports','communityportal_tenants','communityportal_memberships','communityportal_support_settings','communityportal_support_credentials','communityportal_support_reports','communityportal_support_usage','communityportal_support_rate')) <> 9 THEN
  RAISE EXCEPTION 'Initialization verification failed; transaction rolled back';
 END IF;
 RAISE NOTICE 'CommunityPortal: nine development tables initialized with forced RLS';
END;
$communityportal_bootstrap$;
