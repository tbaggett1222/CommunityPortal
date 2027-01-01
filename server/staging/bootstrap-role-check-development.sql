-- Run entire script ONCE in Neon SQL Editor, CommunityPortal > development >
-- communityportal_dev, with the migration owner. Do not use production.
-- This provisions only the pre-existing synthetic test HOA administrator.
-- Atomic; refuses existing role tables or ambiguous test administrator.
DO $role_setup$
DECLARE admin_id uuid; admin_issuer text; admin_subject text; n integer;
BEGIN
 IF current_database() <> 'communityportal_dev' THEN RAISE EXCEPTION 'Select development database'; END IF;
 IF NOT has_schema_privilege(current_user,'public','CREATE') OR current_user LIKE 'communityportal_dev_%' THEN
  RAISE EXCEPTION 'Migration owner required';
 END IF;
 PERFORM pg_advisory_xact_lock(73174013);
 IF to_regclass('public.communityportal_role_policies') IS NOT NULL OR
    to_regclass('public.communityportal_role_assignment_events') IS NOT NULL THEN
  RAISE EXCEPTION 'Role tables already exist; inspect before continuing';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname='communityportal_dev_identity_reader'
  AND r.rolcanlogin AND NOT(r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication)
  AND NOT EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid)) THEN
  RAISE EXCEPTION 'Restricted identity reader required';
 END IF;
 PERFORM set_config('portal.tenant_id','communityportal-dev-test',true);
 SELECT count(*) INTO n FROM public.communityportal_memberships m JOIN public.communityportal_tenants t USING(tenant_id)
 WHERE m.tenant_id='communityportal-dev-test' AND m.active AND t.active AND m.role='full_admin';
 IF n<>1 THEN RAISE EXCEPTION 'Exactly one existing synthetic test administrator required'; END IF;
 SELECT m.actor_id,m.issuer,m.subject INTO STRICT admin_id,admin_issuer,admin_subject
 FROM public.communityportal_memberships m JOIN public.communityportal_tenants t USING(tenant_id)
 WHERE m.tenant_id='communityportal-dev-test' AND m.active AND t.active AND m.role='full_admin';
 PERFORM set_config('portal.tenant_id','communityportal-dev-denied',true);
 IF EXISTS(SELECT 1 FROM public.communityportal_memberships WHERE tenant_id='communityportal-dev-denied' AND issuer=admin_issuer AND subject=admin_subject) THEN
  RAISE EXCEPTION 'Test administrator has unexpected other HOA membership';
 END IF;
 PERFORM set_config('portal.tenant_id','communityportal-dev-test',true);

-- PROPOSED ONLY. Apply in isolated development after identity migration review.
-- No role grants, no automatic migration of legacy roles, and no production activation.
CREATE TABLE public.communityportal_role_policies (
 tenant_id text NOT NULL REFERENCES public.communityportal_tenants(tenant_id),
 policy_version integer NOT NULL CHECK (policy_version > 0),
 policy jsonb NOT NULL CHECK (jsonb_typeof(policy) = 'object'),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id, policy_version),
 FOREIGN KEY (tenant_id, created_by)
   REFERENCES public.communityportal_memberships(tenant_id, actor_id)
);
ALTER TABLE public.communityportal_role_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_role_policies FORCE ROW LEVEL SECURITY;
CREATE POLICY role_policy_tenant ON public.communityportal_role_policies
 USING (tenant_id = nullif(current_setting('portal.tenant_id', true), ''))
 WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id', true), ''));
REVOKE ALL ON public.communityportal_role_policies FROM PUBLIC;
-- Runtime grants must be separately reviewed: SELECT, INSERT only for the
-- configuration writer; SELECT only for the identity/authorization reader.
-- Initial version and administrator provisioning are controlled deployment tasks.

-- PROPOSED ONLY. Immutable assignment events; latest event controls each actor/role.
-- Apply after 013 in reviewed development deployment. Runtime has no write grant.
CREATE TABLE public.communityportal_role_assignment_events (
 tenant_id text NOT NULL REFERENCES public.communityportal_tenants(tenant_id),
 event_id bigint GENERATED ALWAYS AS IDENTITY,
 actor_id uuid NOT NULL,
 role_id text NOT NULL CHECK (role_id IN ('owner','board','acc','finance','maintenance','attorney','hoa_admin') OR role_id ~ '^custom_[A-Za-z0-9_-]{1,53}$'),
 event_type text NOT NULL CHECK (event_type IN ('grant','revoke')),
 expires_at timestamptz,
 platform_provisioned boolean NOT NULL DEFAULT false,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id,event_id),
 FOREIGN KEY (tenant_id,actor_id) REFERENCES public.communityportal_memberships(tenant_id,actor_id),
 FOREIGN KEY (tenant_id,created_by) REFERENCES public.communityportal_memberships(tenant_id,actor_id),
 CHECK (event_type <> 'revoke' OR expires_at IS NULL),
 CHECK (role_id <> 'hoa_admin' OR platform_provisioned = true),
 CHECK (role_id = 'hoa_admin' OR platform_provisioned = false),
 CHECK (expires_at IS NULL OR expires_at > created_at)
);
CREATE INDEX role_assignment_latest ON public.communityportal_role_assignment_events(tenant_id,actor_id,role_id,event_id DESC);
ALTER TABLE public.communityportal_role_assignment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_role_assignment_events FORCE ROW LEVEL SECURITY;
CREATE POLICY role_assignment_tenant ON public.communityportal_role_assignment_events
 USING (tenant_id = nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_role_assignment_events FROM PUBLIC;
-- SELECT only for existing restricted identity reader, after permission review.
-- Future writer must use an independently reviewed privilege boundary that
-- prevents creation/revocation of administrator grants by HOA administrators.

 -- Explicit synthetic administrator provisioning; no other membership is converted.
 INSERT INTO public.communityportal_role_policies(tenant_id,policy_version,policy,created_by)
 VALUES('communityportal-dev-test',1,'{"roles":{"owner":["acc.read_own","acc.submit","acc.update_own","connect.read","connect.write","governance.published.read","home.read","profile.read_own","records.published.read","vote.cast","vote.read"],"board":["acc.policy.read","acc.read_all","connect.read","documents.finance.read","documents.governance.read","documents.internal.read","documents.operations.read","documents.read","governance.assessment.read","governance.published.read","home.read","reports.read","unity.read","vote.read"],"acc":["acc.policy.read","acc.read_all","acc.review","documents.governance.read","documents.read","governance.published.read","home.read"],"finance":["documents.finance.read","documents.finance.write","documents.read","documents.write","finance.manage","finance.read","home.read"],"maintenance":["documents.operations.read","documents.operations.write","documents.read","documents.write","home.read","maintenance.manage","maintenance.read"],"attorney":["governance.published.read","home.read","legal.assigned.read"]},"customRoles":[]}'::jsonb,admin_id);
 INSERT INTO public.communityportal_role_assignment_events(tenant_id,actor_id,role_id,event_type,platform_provisioned,created_by)
 VALUES('communityportal-dev-test',admin_id,'hoa_admin','grant',true,admin_id);
 GRANT SELECT ON public.communityportal_role_policies,public.communityportal_role_assignment_events TO communityportal_dev_identity_reader;
 IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname IN ('communityportal_role_policies','communityportal_role_assignment_events')
      AND c.relrowsecurity AND c.relforcerowsecurity AND pg_get_userbyid(c.relowner)<>'communityportal_dev_identity_reader')<>2 THEN
  RAISE EXCEPTION 'Role table isolation not verified';
 END IF;
 IF EXISTS(SELECT 1 FROM (VALUES ('communityportal_role_policies'),('communityportal_role_assignment_events')) AS v(name)
 CROSS JOIN (VALUES ('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('TRIGGER'),('REFERENCES')) AS p(privilege)
 WHERE has_table_privilege('communityportal_dev_identity_reader','public.'||v.name,p.privilege)) THEN
  RAISE EXCEPTION 'Excess privilege on identity reader';
 END IF;
 RAISE NOTICE 'Development role schema and one synthetic administrator assignment initialized';
END;
$role_setup$;
