-- Proposed additive migration; no live deployment or grants.
CREATE TABLE public.communityportal_acc_policies (
 tenant_id text NOT NULL CHECK (tenant_id ~ '^[A-Za-z0-9_-]{1,60}$'),
 policy_version integer NOT NULL CHECK (policy_version >= 1),
 policy jsonb NOT NULL CHECK (jsonb_typeof(policy) = 'object' AND (policy->>'approvalMode') IS NOT DISTINCT FROM 'majority'),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id,policy_version)
);
ALTER TABLE public.communityportal_acc_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_acc_policies FORCE ROW LEVEL SECURITY;
CREATE POLICY communityportal_acc_policy_scope ON public.communityportal_acc_policies
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_acc_policies FROM PUBLIC;
-- Grant only SELECT/INSERT to the restricted policy service after verification.
-- No UPDATE/DELETE/TRUNCATE, schema ownership or BYPASSRLS.
-- The next project migration must pin each application to a verified policy version.
