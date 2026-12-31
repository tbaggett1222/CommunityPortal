-- Development-only synthetic administration. No automatic production migration.
CREATE TABLE public.communityportal_registry_audit (
 audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 tenant_id text NOT NULL REFERENCES public.communityportal_tenants(tenant_id),
 admin_actor uuid NOT NULL,
 target_actor uuid NOT NULL,
 action text NOT NULL CHECK(action IN ('approve','revoke','assign','deactivate')),
 lot_key text,
 access_role text,
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,admin_actor) REFERENCES public.communityportal_memberships(tenant_id,actor_id),
 FOREIGN KEY(tenant_id,target_actor) REFERENCES public.communityportal_resident_profiles(tenant_id,actor_id)
);
ALTER TABLE public.communityportal_registry_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_registry_audit FORCE ROW LEVEL SECURITY;
CREATE POLICY registry_audit_scope ON public.communityportal_registry_audit
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_registry_audit FROM PUBLIC;
-- The function accepts verified identity, not a browser-selected tenant.
-- It can only update existing synthetic registrations and active synthetic lots.
CREATE FUNCTION public.communityportal_dev_registry_action(
 p_issuer text,p_subject text,p_action text,p_actor uuid,p_lot text,p_access text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $func$
DECLARE
 t constant text := 'communityportal-dev-test';
 admin_id uuid;
 status_now text;
 old_role text;
 changed integer;
BEGIN
 IF current_database()<>'communityportal_dev' THEN RAISE EXCEPTION 'Development only' USING ERRCODE='42501'; END IF;
 PERFORM set_config('portal.tenant_id',t,true);
 SELECT m.actor_id INTO admin_id FROM public.communityportal_memberships m
 JOIN public.communityportal_tenants h ON h.tenant_id=m.tenant_id
 WHERE m.tenant_id=t AND m.issuer=p_issuer AND m.subject=p_subject AND m.active AND h.active AND m.role='full_admin'
 FOR SHARE OF m,h;
 IF admin_id IS NULL THEN RAISE EXCEPTION 'Registry access denied' USING ERRCODE='42501'; END IF;
 IF p_action='read' THEN
  IF p_actor IS NOT NULL OR p_lot IS NOT NULL OR p_access IS NOT NULL THEN RAISE EXCEPTION 'Invalid request' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object(
   'residents',coalesce((SELECT jsonb_agg(jsonb_build_object('actor',r.actor_id,'status',r.registration_status) ORDER BY r.actor_id)
    FROM public.communityportal_resident_profiles r JOIN public.communityportal_memberships m USING(tenant_id,actor_id)
    WHERE r.tenant_id=t AND m.issuer='https://synthetic.invalid' AND m.role='resident'),'[]'::jsonb),
   'lots',coalesce((SELECT jsonb_agg(lot_key ORDER BY lot_key) FROM public.communityportal_lots WHERE tenant_id=t AND active AND lot_key LIKE 'synthetic-%'),'[]'::jsonb),
   'assignments',coalesce((SELECT jsonb_agg(jsonb_build_object('actor',a.actor_id,'lot',a.lot_key,'access',a.access_role) ORDER BY a.lot_key,a.actor_id)
    FROM public.communityportal_lot_assignments a JOIN public.communityportal_memberships m USING(tenant_id,actor_id)
    JOIN public.communityportal_lots l USING(tenant_id,lot_key)
    WHERE a.tenant_id=t AND a.active AND l.active AND l.lot_key LIKE 'synthetic-%' AND m.issuer='https://synthetic.invalid' AND m.role='resident'),'[]'::jsonb),
   'audit',coalesce((SELECT jsonb_agg(jsonb_build_object('action',q.action,'actor',q.target_actor,'lot',q.lot_key,'access',q.access_role,'at',q.occurred_at) ORDER BY q.audit_id DESC)
    FROM (SELECT * FROM public.communityportal_registry_audit WHERE tenant_id=t ORDER BY audit_id DESC LIMIT 12) q),'[]'::jsonb)
  );
 END IF;
 IF p_action NOT IN ('approve','revoke','assign','deactivate') OR p_actor IS NULL THEN RAISE EXCEPTION 'Invalid request' USING ERRCODE='22023'; END IF;
 SELECT r.registration_status INTO status_now FROM public.communityportal_resident_profiles r
 JOIN public.communityportal_memberships m USING(tenant_id,actor_id)
 WHERE r.tenant_id=t AND r.actor_id=p_actor AND m.issuer='https://synthetic.invalid' AND m.role='resident' FOR UPDATE OF r;
 IF status_now IS NULL THEN RAISE EXCEPTION 'Unknown synthetic resident' USING ERRCODE='42501'; END IF;
 IF p_action IN ('approve','revoke') THEN
  IF p_lot IS NOT NULL OR p_access IS NOT NULL THEN RAISE EXCEPTION 'Invalid request' USING ERRCODE='22023'; END IF;
  IF p_action='approve' AND status_now='pending' THEN
   UPDATE public.communityportal_resident_profiles SET registration_status='approved' WHERE tenant_id=t AND actor_id=p_actor;
  ELSIF p_action='revoke' AND status_now='approved' THEN
   UPDATE public.communityportal_resident_profiles SET registration_status='revoked' WHERE tenant_id=t AND actor_id=p_actor;
   UPDATE public.communityportal_lot_assignments SET active=false WHERE tenant_id=t AND actor_id=p_actor AND active;
  ELSE RAISE EXCEPTION 'Invalid registration transition' USING ERRCODE='22023'; END IF;
 ELSIF p_action IN ('assign','deactivate') THEN
  IF p_lot IS NULL OR p_lot NOT LIKE 'synthetic-%' THEN RAISE EXCEPTION 'Invalid lot' USING ERRCODE='22023'; END IF;
  PERFORM 1 FROM public.communityportal_lots WHERE tenant_id=t AND lot_key=p_lot AND active FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid lot' USING ERRCODE='22023'; END IF;
  IF p_action='assign' THEN
   IF status_now<>'approved' OR p_access IS NULL OR p_access NOT IN ('primary_voter','secondary_resident') THEN RAISE EXCEPTION 'Invalid assignment' USING ERRCODE='22023'; END IF;
   INSERT INTO public.communityportal_lot_assignments(tenant_id,lot_key,actor_id,access_role,active) VALUES(t,p_lot,p_actor,p_access,true)
   ON CONFLICT(tenant_id,lot_key,actor_id) DO UPDATE SET active=true,access_role=EXCLUDED.access_role WHERE NOT communityportal_lot_assignments.active;
   GET DIAGNOSTICS changed=ROW_COUNT;
   IF changed<>1 THEN RAISE EXCEPTION 'Deactivate current assignment first' USING ERRCODE='22023'; END IF;
  ELSE
   IF p_access IS NOT NULL THEN RAISE EXCEPTION 'Invalid request' USING ERRCODE='22023'; END IF;
   UPDATE public.communityportal_lot_assignments SET active=false WHERE tenant_id=t AND actor_id=p_actor AND lot_key=p_lot AND active RETURNING access_role INTO old_role;
   IF NOT FOUND THEN RAISE EXCEPTION 'No active assignment' USING ERRCODE='22023'; END IF;
  END IF;
 END IF;
 INSERT INTO public.communityportal_registry_audit(tenant_id,admin_actor,target_actor,action,lot_key,access_role)
 VALUES(t,admin_id,p_actor,p_action,p_lot,coalesce(p_access,old_role));
 RETURN jsonb_build_object('updated',true);
END;
$func$;
REVOKE ALL ON FUNCTION public.communityportal_dev_registry_action(text,text,text,uuid,text,text) FROM PUBLIC;
