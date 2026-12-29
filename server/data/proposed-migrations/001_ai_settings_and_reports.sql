-- PROPOSED ONLY. Review and apply through an approved migration process.
-- Do not grant direct client access. Backend connection role must have only necessary DML,
-- must not be superuser, table owner or BYPASSRLS. Keep DDL owner separate.
BEGIN;
CREATE TABLE communityportal_ai_settings (
  tenant_id text PRIMARY KEY,
  version integer NOT NULL CHECK (version > 0),
  settings jsonb NOT NULL CHECK (jsonb_typeof(settings) = 'object')
);
CREATE TABLE communityportal_ai_reports (
  tenant_id text NOT NULL,
  report_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  report jsonb NOT NULL CHECK (jsonb_typeof(report) = 'object'),
  PRIMARY KEY (tenant_id, report_id)
);
ALTER TABLE communityportal_ai_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE communityportal_ai_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE communityportal_ai_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE communityportal_ai_reports FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_settings_scope ON communityportal_ai_settings
  USING (tenant_id = nullif(current_setting('portal.tenant_id', true), ''))
  WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id', true), ''));
CREATE POLICY tenant_reports_scope ON communityportal_ai_reports
  USING (tenant_id = nullif(current_setting('portal.tenant_id', true), ''))
  WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id', true), ''));
REVOKE ALL ON communityportal_ai_settings, communityportal_ai_reports FROM PUBLIC;
COMMIT;
