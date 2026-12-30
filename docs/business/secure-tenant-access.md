# Secure tenant identity — support foundation (not deployed)

This adds unmounted server-side dependencies for the administrative support API.
It is not a login system, a production deployment, an active migration, or a
change to the existing browser administrator roster. Only the four support
actions are granted to a verified, active full administrator. All other
roles/actions are denied; future modules require separately reviewed policy.

- Select an identity provider that supports RFC 7662 authenticated access-token
  introspection and returns active, iss, sub, aud, client_id, exp and scope.
  Verify that the provider introspects only API access tokens for this client;
  a token type hint alone does not enforce this.
  Configure the HTTPS endpoint, exact issuer, API audience, token client ID,
  introspection client ID/secret and portal access scope server-side.
  See https://www.rfc-editor.org/rfc/rfc7662.html.
- Implement the actual authorization-code + PKCE login and require administrator
  MFA at the identity provider before enabling paid support. No legacy password or
  browser-local admin status is accepted by this adapter. Use short-lived access
  tokens held in memory; never store keys in GitHub Pages or commit them.
- Review and apply the proposed SQL only in a dedicated development database
  after verifying target and existing schema. Create separate migration and
  SELECT-only identity-reader roles, neither available to a browser. The reader
  must not own tables or have BYPASSRLS, superuser or write privileges. Explicitly
  grant SELECT on the two identity tables. Check forced RLS using real PostgreSQL.
  The GUC is a trusted server-set tenant selector, not a security credential:
  never expose this connection or arbitrary SQL execution to clients.
- Provision tenant and membership records from verified administrator onboarding,
  not from the legacy name roster or self-asserted tenant/role headers.
- Create the membership repository with the restricted pool. Compose the token
  verifier and membership repository with createTenantAccess, then compose its
  authorize with createTenantModuleService.authorizeAction. Pass authenticate
  and verifyMutation to createSupportHttpHandler. The exact HTTPS browser origin
  must agree across both adapters. Restrict the host to reviewed routes and
  provide rate limiting, tenant-scoped repositories, policies and budget ledger.
- Request actors are opaque in-process objects; never serialize or persist them,
  reuse them for later requests or background jobs, or substitute an actor ID.
  Tokens are checked for each new request and membership is rechecked per action;
  revocation during an already active request is not guaranteed to interrupt an
  upstream call. Use short token lifetimes and independently authorize jobs.
- Before deployment, test real identity claims, login/logout, revocation, RLS,
  cross-HOA separation, audit logs, credential handling, provider billing and
  end-to-end behavior. This change makes no network calls on deployment and
  does not activate Grok or modify Falling Waters.

Local unit tests use synthetic identities and mocked PostgreSQL and introspection.
The new HTTP composition test uses an in-process request fixture; the existing HTTP regression test uses loopback only. No paid provider is called.
