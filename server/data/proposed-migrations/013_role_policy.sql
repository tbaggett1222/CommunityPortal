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
