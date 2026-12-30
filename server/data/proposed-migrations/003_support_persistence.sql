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
