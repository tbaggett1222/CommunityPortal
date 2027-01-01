-- PROPOSED ONLY. Apply 011 and 012 first, to EMPTY ACC tables in isolated development.
-- No grants, no real data, no production activation. Review all three in one migration rollout.
-- This migration deliberately refuses existing projects; do not use as an upgrade of populated tables.
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM public.communityportal_acc_projects) THEN
  RAISE EXCEPTION 'ACC projects already exist; reviewed data migration required';
 END IF;
END $$;
ALTER TABLE public.communityportal_acc_projects ADD COLUMN policy_version integer NOT NULL CHECK (policy_version>=1);
ALTER TABLE public.communityportal_acc_projects ADD CONSTRAINT communityportal_acc_project_policy
 FOREIGN KEY (tenant_id,policy_version) REFERENCES public.communityportal_acc_policies(tenant_id,policy_version);

CREATE TABLE public.communityportal_acc_approval_rounds (
 tenant_id text NOT NULL,
 round_id uuid NOT NULL,
 project_id uuid NOT NULL,
 project_revision integer NOT NULL CHECK(project_revision>=1),
 policy_version integer NOT NULL,
 target_stage text NOT NULL CHECK(target_stage IN ('preliminary_approved','approved','authorized','completed')),
 committee uuid[] NOT NULL CHECK(cardinality(committee) BETWEEN 1 AND 100 AND array_ndims(committee)=1 AND array_position(committee,NULL) IS NULL),
 evidence_digest text NOT NULL CHECK(evidence_digest ~ '^[a-f0-9]{64}$'),
 opened_by uuid NOT NULL CHECK(opened_by=ANY(committee)),
 opened_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,round_id),
 UNIQUE(tenant_id,project_id,project_revision,target_stage),
 FOREIGN KEY(tenant_id,project_id) REFERENCES public.communityportal_acc_projects(tenant_id,project_id),
 FOREIGN KEY(tenant_id,policy_version) REFERENCES public.communityportal_acc_policies(tenant_id,policy_version)
);
CREATE TABLE public.communityportal_acc_approval_votes (
 tenant_id text NOT NULL,
 round_id uuid NOT NULL,
 voter_id uuid NOT NULL,
 decision text NOT NULL CHECK(decision IN ('approve','reject','abstain')),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,round_id,voter_id),
 FOREIGN KEY(tenant_id,round_id) REFERENCES public.communityportal_acc_approval_rounds(tenant_id,round_id)
);
ALTER TABLE public.communityportal_acc_approval_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_acc_approval_rounds FORCE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_acc_approval_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_acc_approval_votes FORCE ROW LEVEL SECURITY;
CREATE POLICY communityportal_acc_rounds_scope ON public.communityportal_acc_approval_rounds
 USING(tenant_id=nullif(current_setting('portal.tenant_id',true),'')) WITH CHECK(tenant_id=nullif(current_setting('portal.tenant_id',true),''));
CREATE POLICY communityportal_acc_votes_scope ON public.communityportal_acc_approval_votes
 USING(tenant_id=nullif(current_setting('portal.tenant_id',true),'')) WITH CHECK(tenant_id=nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_acc_approval_rounds,public.communityportal_acc_approval_votes FROM PUBLIC;

CREATE FUNCTION public.communityportal_acc_validate_round() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE p public.communityportal_acc_projects%ROWTYPE;
BEGIN
 SELECT * INTO STRICT p FROM public.communityportal_acc_projects WHERE tenant_id=NEW.tenant_id AND project_id=NEW.project_id FOR UPDATE;
 IF p.revision<>NEW.project_revision OR p.policy_version<>NEW.policy_version
 OR cardinality(NEW.committee)<>(SELECT count(DISTINCT member) FROM unnest(NEW.committee) AS member)
 OR NOT ((NEW.target_stage='preliminary_approved' AND p.project_type='new_build' AND p.stage='under_review')
 OR (NEW.target_stage='approved' AND ((p.project_type='new_build' AND p.stage='final_review') OR (p.project_type<>'new_build' AND p.stage='under_review')))
 OR (NEW.target_stage='authorized' AND p.stage='approved')
 OR (NEW.target_stage='completed' AND p.stage IN ('inspection','site_verification')))
 THEN RAISE EXCEPTION 'Invalid approval round'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER communityportal_acc_round_guard BEFORE INSERT ON public.communityportal_acc_approval_rounds
 FOR EACH ROW EXECUTE FUNCTION public.communityportal_acc_validate_round();

CREATE FUNCTION public.communityportal_acc_validate_vote() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE r public.communityportal_acc_approval_rounds%ROWTYPE; p public.communityportal_acc_projects%ROWTYPE;
BEGIN
 SELECT * INTO STRICT r FROM public.communityportal_acc_approval_rounds WHERE tenant_id=NEW.tenant_id AND round_id=NEW.round_id;
 SELECT * INTO STRICT p FROM public.communityportal_acc_projects WHERE tenant_id=r.tenant_id AND project_id=r.project_id FOR UPDATE;
 IF p.revision<>r.project_revision OR p.policy_version<>r.policy_version OR NOT (NEW.voter_id=ANY(r.committee))
 THEN RAISE EXCEPTION 'Stale or unauthorized approval vote'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER communityportal_acc_vote_guard BEFORE INSERT ON public.communityportal_acc_approval_votes
 FOR EACH ROW EXECUTE FUNCTION public.communityportal_acc_validate_vote();

CREATE FUNCTION public.communityportal_acc_require_majority() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE r public.communityportal_acc_approval_rounds%ROWTYPE; approvals integer;
BEGIN
 IF NEW.policy_version<>OLD.policy_version THEN RAISE EXCEPTION 'Project policy version is immutable'; END IF;
 IF NEW.stage NOT IN ('preliminary_approved','approved','authorized','completed') THEN RETURN NEW; END IF;
 SELECT * INTO STRICT r FROM public.communityportal_acc_approval_rounds
 WHERE tenant_id=OLD.tenant_id AND project_id=OLD.project_id AND project_revision=OLD.revision AND policy_version=OLD.policy_version AND target_stage=NEW.stage;
 SELECT count(*) INTO approvals FROM public.communityportal_acc_approval_votes
 WHERE tenant_id=r.tenant_id AND round_id=r.round_id AND decision='approve' AND voter_id=ANY(r.committee);
 IF approvals < cardinality(r.committee)/2+1 THEN RAISE EXCEPTION 'Majority approval required'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER communityportal_acc_majority_guard BEFORE UPDATE ON public.communityportal_acc_projects
 FOR EACH ROW EXECUTE FUNCTION public.communityportal_acc_require_majority();

-- Immutable historic decisions, even if a writer is accidentally over-granted.
CREATE FUNCTION public.communityportal_acc_immutable_decision() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN RAISE EXCEPTION 'Approval history is immutable'; END $$;
CREATE TRIGGER communityportal_acc_round_immutable BEFORE UPDATE OR DELETE ON public.communityportal_acc_approval_rounds
 FOR EACH ROW EXECUTE FUNCTION public.communityportal_acc_immutable_decision();
CREATE TRIGGER communityportal_acc_vote_immutable BEFORE UPDATE OR DELETE ON public.communityportal_acc_approval_votes
 FOR EACH ROW EXECUTE FUNCTION public.communityportal_acc_immutable_decision();
-- Future narrowly scoped trusted runtime: SELECT/INSERT only on approvals; SELECT/INSERT/UPDATE projects, INSERT events, SELECT policies.
-- No UPDATE/DELETE/TRUNCATE of decisions, no DDL/table ownership/BYPASSRLS.
-- The server MUST revalidate current membership/roles, full committee roster and verified document/checklist digest before recording a vote or advancing.
-- The database checks snapshot membership and majority; it cannot independently verify external identity/lot authority or actual evidence.
