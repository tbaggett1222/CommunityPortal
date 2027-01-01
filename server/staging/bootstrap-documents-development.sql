-- Proposed isolated development role; do not execute in production.
-- Run only with explicit approval; password is provisioned separately in Neon and Render.
DO $$
BEGIN
 IF current_database()<>'communityportal_dev' THEN RAISE EXCEPTION 'Wrong database'; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='communityportal_dev_document_runtime') THEN RAISE EXCEPTION 'Document role already exists'; END IF;
 IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='communityportal_document_versions' AND column_name='category') THEN RAISE EXCEPTION 'Document category migration missing'; END IF;
 CREATE ROLE communityportal_dev_document_runtime NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
 GRANT USAGE ON SCHEMA public TO communityportal_dev_document_runtime;
 GRANT SELECT,INSERT,UPDATE ON public.communityportal_document_versions TO communityportal_dev_document_runtime;
END;
$$;
