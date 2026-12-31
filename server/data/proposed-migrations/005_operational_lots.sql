-- Proposed development migration. Do not run automatically at application
-- startup. Do not import production data. Grant a separate restricted
-- operations-read role only after testing this migration in development.
CREATE TABLE public.communityportal_lots (
 tenant_id text NOT NULL REFERENCES public.communityportal_tenants(tenant_id),
 lot_key text NOT NULL CHECK (lot_key ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$'),
 lot_label text NOT NULL CHECK (char_length(btrim(lot_label)) BETWEEN 1 AND 80),
 contacted boolean NOT NULL DEFAULT false,
 active boolean NOT NULL DEFAULT true,
 PRIMARY KEY (tenant_id, lot_key)
);
ALTER TABLE public.communityportal_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_lots FORCE ROW LEVEL SECURITY;
CREATE POLICY operational_lots_scope ON public.communityportal_lots
 USING (tenant_id = nullif(current_setting('portal.tenant_id', true), ''))
 WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id', true), ''));
REVOKE ALL ON public.communityportal_lots FROM PUBLIC;
-- No credentials, owner names, addresses, authentication secrets or ballots.
-- Role creation, SELECT-only grant, synthetic rows and RLS negative tests
-- belong in the separate development provisioning step.
