-- Proposed, additive tenant-database migration. Review and test before applying.
-- Deliberately no runtime grants, routes, seed data, or production activation.
-- 012 and 015 are mandatory before granting any runtime project access.
CREATE TABLE public.communityportal_acc_projects (
 tenant_id text NOT NULL CHECK (tenant_id ~ '^[A-Za-z0-9_-]{1,60}$'),
 project_id uuid NOT NULL,
 lot_key text NOT NULL CHECK (length(btrim(lot_key)) BETWEEN 1 AND 100),
 submitted_by uuid NOT NULL,
 project_type text NOT NULL CHECK (project_type IN ('new_build','addition','exterior_change')),
 title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
 stage text NOT NULL DEFAULT 'submitted' CHECK (stage IN ('submitted','under_review','revision_requested','preliminary_approved','final_submitted','final_review','final_revision','approved','authorized','declined','construction','inspection','non_compliant','site_requirements_outstanding','site_verification','completed','withdrawn')),
 revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id,project_id)
);
CREATE INDEX communityportal_acc_projects_stage ON public.communityportal_acc_projects(tenant_id,stage,updated_at DESC);
CREATE INDEX communityportal_acc_projects_owner ON public.communityportal_acc_projects(tenant_id,submitted_by,updated_at DESC);
CREATE TABLE public.communityportal_acc_events (
 tenant_id text NOT NULL,
 project_id uuid NOT NULL,
 revision integer NOT NULL CHECK (revision >= 1),
 actor_id uuid NOT NULL,
 from_stage text,
 to_stage text NOT NULL,
 reason text NOT NULL CHECK (length(reason) <= 2000),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id,project_id,revision),
 FOREIGN KEY (tenant_id,project_id) REFERENCES public.communityportal_acc_projects(tenant_id,project_id)
);
ALTER TABLE public.communityportal_acc_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_acc_projects FORCE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_acc_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_acc_events FORCE ROW LEVEL SECURITY;
CREATE POLICY communityportal_acc_projects_scope ON public.communityportal_acc_projects
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
CREATE POLICY communityportal_acc_events_scope ON public.communityportal_acc_events
 USING (tenant_id=nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_acc_projects,public.communityportal_acc_events FROM PUBLIC;
CREATE FUNCTION public.communityportal_acc_transition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.stage<>'submitted' OR NEW.revision<>1 THEN RAISE EXCEPTION 'Invalid initial project state'; END IF;
 ELSE
  IF (NEW.tenant_id,NEW.project_id,NEW.lot_key,NEW.submitted_by,NEW.project_type,NEW.title,NEW.created_at)
     IS DISTINCT FROM (OLD.tenant_id,OLD.project_id,OLD.lot_key,OLD.submitted_by,OLD.project_type,OLD.title,OLD.created_at)
     OR NEW.revision<>OLD.revision+1
  THEN RAISE EXCEPTION 'Invalid project revision'; END IF;
  IF NOT ((OLD.stage='submitted' AND NEW.stage IN ('under_review','withdrawn'))
    OR (OLD.stage='under_review' AND (NEW.stage IN ('revision_requested','declined','withdrawn') OR (OLD.project_type='new_build' AND NEW.stage='preliminary_approved') OR (OLD.project_type<>'new_build' AND NEW.stage='approved')))
    OR (OLD.stage='revision_requested' AND NEW.stage IN ('submitted','withdrawn'))
    OR (OLD.stage='preliminary_approved' AND NEW.stage IN ('final_submitted','withdrawn'))
    OR (OLD.stage='final_submitted' AND NEW.stage IN ('final_review','withdrawn'))
    OR (OLD.stage='final_review' AND NEW.stage IN ('final_revision','approved','declined','withdrawn'))
    OR (OLD.stage='final_revision' AND NEW.stage IN ('final_submitted','withdrawn'))
    OR (OLD.stage='approved' AND (NEW.stage IN ('authorized','withdrawn') OR (OLD.project_type='new_build' AND NEW.stage='final_revision') OR (OLD.project_type<>'new_build' AND NEW.stage='revision_requested')))
    OR (OLD.stage='authorized' AND NEW.stage IN ('construction','withdrawn'))
    OR (OLD.stage='construction' AND NEW.stage IN ('inspection','non_compliant','site_requirements_outstanding'))
    OR (OLD.stage='inspection' AND NEW.stage IN ('construction','non_compliant','site_requirements_outstanding','completed'))
    OR (OLD.stage='non_compliant' AND NEW.stage IN ('construction','site_requirements_outstanding'))
    OR (OLD.stage='site_requirements_outstanding' AND NEW.stage='site_verification')
    OR (OLD.stage='site_verification' AND NEW.stage IN ('site_requirements_outstanding','completed'))
    OR (OLD.stage='completed' AND NEW.stage='site_requirements_outstanding'))
  THEN RAISE EXCEPTION 'Invalid project transition'; END IF;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER communityportal_acc_transition BEFORE INSERT OR UPDATE ON public.communityportal_acc_projects
 FOR EACH ROW EXECUTE FUNCTION public.communityportal_acc_transition();
-- Transactional audit inserted by server repository; runtime must have no UPDATE/DELETE/TRUNCATE on events,
-- no DELETE or TRUNCATE on projects, and must not own tables or have BYPASSRLS.
-- Tenant placement and verified membership/lot assignment are enforced by the trusted server, not client fields.
