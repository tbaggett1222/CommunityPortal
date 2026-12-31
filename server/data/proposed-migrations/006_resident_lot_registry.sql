-- Development-first resident registry; never auto-run or import real data.
-- A verified identity is not proof of lot ownership. Approval and assignment
-- require a trusted administrator. No browser-selected role or lot grants.
CREATE TABLE public.communityportal_resident_profiles (
 tenant_id text NOT NULL,
 actor_id uuid NOT NULL,
 registration_status text NOT NULL DEFAULT 'pending' CHECK (registration_status IN ('pending','approved','revoked')),
 PRIMARY KEY (tenant_id, actor_id),
 FOREIGN KEY (tenant_id,actor_id) REFERENCES public.communityportal_memberships(tenant_id,actor_id)
);
CREATE TABLE public.communityportal_lot_assignments (
 tenant_id text NOT NULL,
 lot_key text NOT NULL,
 actor_id uuid NOT NULL,
 access_role text NOT NULL CHECK (access_role IN ('primary_voter','secondary_resident')),
 active boolean NOT NULL DEFAULT false,
 PRIMARY KEY (tenant_id,lot_key,actor_id),
 FOREIGN KEY (tenant_id,lot_key) REFERENCES public.communityportal_lots(tenant_id,lot_key),
 FOREIGN KEY (tenant_id,actor_id) REFERENCES public.communityportal_resident_profiles(tenant_id,actor_id)
);
-- The unique index enforces a single active designated primary per lot,
-- even during concurrent assignment attempts.
CREATE UNIQUE INDEX communityportal_one_active_primary_per_lot
 ON public.communityportal_lot_assignments(tenant_id,lot_key)
 WHERE active AND access_role='primary_voter';
ALTER TABLE public.communityportal_resident_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_resident_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_lot_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_lot_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY resident_profile_scope ON public.communityportal_resident_profiles
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
CREATE POLICY resident_lot_assignment_scope ON public.communityportal_lot_assignments
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_resident_profiles,public.communityportal_lot_assignments FROM PUBLIC;
-- Explicit dev grants and synthetic seed are separate from schema.
-- A designated primary is NOT automatically an eligible voter: future
-- ballot authorization must verify current identity, membership, approval,
-- active assignment, active lot, and the applicable voting/eligibility rules.
