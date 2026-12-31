-- Additive migration; apply to an approved tenant database only.
CREATE TABLE public.communityportal_document_versions (
 tenant_id text NOT NULL CHECK (tenant_id ~ '^[A-Za-z0-9_-]{1,60}$'),
 document_id text NOT NULL CHECK (document_id ~ '^[A-Za-z0-9_-]{1,60}$'),
 version_id uuid NOT NULL,
 title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
 size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 5 AND 12582912),
 sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
 state text NOT NULL DEFAULT 'upload_pending' CHECK (state IN ('upload_pending','scan_pending','clean','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (tenant_id,document_id,version_id)
);
CREATE TABLE public.communityportal_document_selection (
 tenant_id text NOT NULL,
 document_id text NOT NULL,
 version_id uuid NOT NULL,
 PRIMARY KEY (tenant_id,document_id),
 FOREIGN KEY (tenant_id,document_id,version_id)
 REFERENCES public.communityportal_document_versions (tenant_id,document_id,version_id)
);
ALTER TABLE public.communityportal_document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_document_versions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_document_selection ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communityportal_document_selection FORCE ROW LEVEL SECURITY;
CREATE POLICY communityportal_document_versions_scope ON public.communityportal_document_versions
 USING (tenant_id = nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id',true),''));
CREATE POLICY communityportal_document_selection_scope ON public.communityportal_document_selection
 USING (tenant_id = nullif(current_setting('portal.tenant_id',true),''))
 WITH CHECK (tenant_id = nullif(current_setting('portal.tenant_id',true),''));
REVOKE ALL ON public.communityportal_document_versions,public.communityportal_document_selection FROM PUBLIC;
-- Separate trusted intake/scanner/catalog roles to be granted by the deployment operator.
-- Never grant the browser a database role or let it set portal.tenant_id.
-- Version metadata remains immutable; only controlled state transitions are allowed.
CREATE FUNCTION public.communityportal_document_version_transition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  IF NEW.state <> 'upload_pending' THEN RAISE EXCEPTION 'Invalid initial document state'; END IF;
 ELSE
  IF (NEW.tenant_id,NEW.document_id,NEW.version_id,NEW.title,NEW.size_bytes,NEW.sha256,NEW.created_at)
     IS DISTINCT FROM (OLD.tenant_id,OLD.document_id,OLD.version_id,OLD.title,OLD.size_bytes,OLD.sha256,OLD.created_at)
  THEN RAISE EXCEPTION 'Document version metadata is immutable'; END IF;
  IF NOT ((OLD.state='upload_pending' AND NEW.state='scan_pending') OR
          (OLD.state='scan_pending' AND NEW.state IN ('clean','rejected')))
  THEN RAISE EXCEPTION 'Invalid document state transition'; END IF;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER communityportal_document_version_transition
 BEFORE INSERT OR UPDATE ON public.communityportal_document_versions
 FOR EACH ROW EXECUTE FUNCTION public.communityportal_document_version_transition();
CREATE FUNCTION public.communityportal_document_selection_clean() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.communityportal_document_versions v WHERE
  v.tenant_id=NEW.tenant_id AND v.document_id=NEW.document_id AND v.version_id=NEW.version_id AND v.state='clean')
 THEN RAISE EXCEPTION 'Document version must be clean before selection'; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER communityportal_document_selection_clean
 BEFORE INSERT OR UPDATE ON public.communityportal_document_selection
 FOR EACH ROW EXECUTE FUNCTION public.communityportal_document_selection_clean();
