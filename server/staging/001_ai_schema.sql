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
