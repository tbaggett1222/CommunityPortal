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
