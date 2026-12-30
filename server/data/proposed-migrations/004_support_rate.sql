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
