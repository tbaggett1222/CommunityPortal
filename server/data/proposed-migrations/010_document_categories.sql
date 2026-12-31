-- Existing documents in the Stage 4 catalog were exclusively CC&Rs.
-- Apply only after review of tenant placement and role grants.
ALTER TABLE public.communityportal_document_versions ADD COLUMN category text NOT NULL DEFAULT 'ccr'
 CHECK (category IN ('ccr','bylaws','rules','acc_guidelines','building_requirements','board_minutes','meeting_notices','policies','correspondence','acc_application','owner_record','legal_correspondence','contractor_invoice','tax','financial_statement','budget','assessment_record','maintenance','contract','insurance','inspection','reserve_study','other'));
CREATE OR REPLACE FUNCTION public.communityportal_document_version_transition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  IF NEW.state <> 'upload_pending' THEN RAISE EXCEPTION 'Invalid initial document state'; END IF;
 ELSE
  IF (NEW.tenant_id,NEW.document_id,NEW.version_id,NEW.title,NEW.size_bytes,NEW.sha256,NEW.created_at,NEW.category)
     IS DISTINCT FROM (OLD.tenant_id,OLD.document_id,OLD.version_id,OLD.title,OLD.size_bytes,OLD.sha256,OLD.created_at,OLD.category)
  THEN RAISE EXCEPTION 'Document version metadata is immutable'; END IF;
  IF NOT ((OLD.state='upload_pending' AND NEW.state='scan_pending') OR
          (OLD.state='scan_pending' AND NEW.state IN ('clean','rejected')))
  THEN RAISE EXCEPTION 'Invalid document state transition'; END IF;
 END IF;
 RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION public.communityportal_document_selection_clean() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.communityportal_document_versions v WHERE
  v.tenant_id=NEW.tenant_id AND v.document_id=NEW.document_id AND v.version_id=NEW.version_id AND v.state='clean' AND v.category='ccr')
 THEN RAISE EXCEPTION 'Selected version must be a clean CC&R'; END IF;
 RETURN NEW;
END;
$$;
-- No public document role or grant added. Category-specific RBAC and read API must be deployed first.
