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
