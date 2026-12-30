# Live Grok support — dedicated development host

This change mounts the reviewed support API in a separate Node.js development
service. It does not deploy anything, connect to Neon, modify the public portal,
run migrations, provision an identity provider, or activate paid requests.
The existing development diagnostics service and Falling Waters remain unchanged.

## First-time operator setup (not yet performed)

1. Verify a dedicated **development** PostgreSQL branch, database
   `communityportal_dev`, and expected host. Review and apply proposed migrations
   002, 003 and 004 in order in development only, under a migration role. Test
   actual RLS and permissions with synthetic tenants, including concurrency and
   rate limits. Create separate LOGIN, non-owner, NOINHERIT, non-superuser,
   NOBYPASSRLS, NOCREATEDB, NOCREATEROLE, NOREPLICATION roles with no role
   memberships. Revoke unnecessary direct, inherited and PUBLIC grants. No
   schema CREATE or cross-role access. Identity role
   `communityportal_dev_identity_reader` gets SELECT only on both identity
   tables. Support role `communityportal_dev_support_runtime` gets SELECT/INSERT/
   UPDATE on settings and rate, SELECT/INSERT/UPDATE/DELETE on credentials,
   INSERT on reports, SELECT/INSERT on usage and column-specific UPDATE only
   for usage status, usage and finalized_at. No extra table/column privileges
   or access to unrelated data. Verify the schema's actual RLS policies, not
   just enabled flags. Never connect this service with an owner credential.
2. Select a compatible OAuth authorization server supporting authenticated RFC
   7662 introspection with the required issuer, audience, subject, client,
   expiry and the configured project-specific scope. Generic mode retains the
   portal.access scope. ZITADEL mode requires its reserved project audience
   scope and validates the matching audience and distinct web client ID. Implement and test real authorization-code
   + PKCE login, administrator MFA, revocation and verified membership
   onboarding. Create synthetic active tenants and full_admin membership, not
   names copied from the legacy browser roster. Do not send identity secrets to
   the browser. Keep access tokens short-lived and in memory. The identity
   provider must distinguish API access tokens from other token types.
3. Use a distinct HTTPS development frontend origin, **not** the existing
   public GitHub Pages origin. Use a private/access-restricted test environment
   and trusted TLS-terminating hosting proxy with edge rate limiting, body and
   connection limits, request timeout adequate for the provider call and no
   logging of credentials/tokens/bodies. The service itself listens HTTP behind
   that proxy; never expose plaintext transport. The operator explicitly
   approves each test tenant and whether its support module is enabled.
4. Configure these in your host's secure environment (never commit values):
   - `PORTAL_SUPPORT_DEV_ONLY=yes`, `PORTAL_DB_ENV=development`,
     `PORTAL_EXPECTED_DB_HOST` (development host only, no scheme/path)
   - `PORTAL_SUPPORT_IDENTITY_DATABASE_URL`, `PORTAL_SUPPORT_DATABASE_URL`:
     full verified-TLS connection strings for the two separate restricted roles
   - `PORTAL_SUPPORT_ALLOWED_ORIGIN`: exact HTTPS test origin, no path
   - `PORTAL_SUPPORT_MASTER_KEY`: securely generated base64 32-byte encryption
     key; backup and rotate using a secret manager. Generate locally with
     `node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64'))"`
     and enter directly into secrets, not chat or logs.
   - `PORTAL_SUPPORT_INTROSPECTION_URL`, `PORTAL_SUPPORT_TOKEN_ISSUER`,
     `PORTAL_SUPPORT_TOKEN_AUDIENCE`, `PORTAL_SUPPORT_INTROSPECTION_CLIENT_ID`,
     `PORTAL_SUPPORT_INTROSPECTION_SECRET`, `PORTAL_SUPPORT_TOKEN_CLIENT_ID`
     from the chosen identity provider. For ZITADEL, set
     `PORTAL_SUPPORT_IDENTITY_PROVIDER=zitadel`, use the HTTPS instance origin
     as issuer, its `/oauth/v2/introspect` endpoint, numeric project ID as
     audience, the API application's Basic credentials for introspection, and
     a different User Agent application's client ID for login. Request OIDC
     `openid` and `urn:zitadel:iam:org:project:id:PROJECT_ID:aud` in the
     authorization flow. Restrict project login to assigned users, enforce MFA,
     and verify the real introspection response before enabling any support
     service. Provider role assignment alone never grants HOA admin membership.
     See https://zitadel.com/docs/apis/openidoauth/scopes.
   - `PORTAL_SUPPORT_DEV_POLICY`, JSON below with operator-approved real test
     tenant ID, compatible Grok model identifier from xAI, and cap in cents:
     `{"tenants":[{"id":"synthetic-hoa","enabled":true,"monthlyCapCents":100}],"model":"REPLACE-WITH-APPROVED-MODEL","quote":null}`
     No model or price is preapproved by this example.
   - `PORTAL_SUPPORT_GENERATION_ENABLED=no` (default). Do not set a global
     XAI_API_KEY or any migration secret on this host.
5. Build command, from the repo root: `npm ci --prefix server/staging`.
   Start command: `node server/staging/support-api.cjs`. The host will refuse
   startup if the development DB target, expected role privileges, forced RLS,
   or configuration are invalid. A successful GET /health verifies process
   liveness only; startup checks do not establish real RLS isolation or ongoing
   database availability. Only the six support routes are mounted. The existing
   diagnostic API is a different process. No Render Blueprint is auto-deployed.
6. With the verified secure frontend (future PR), use the access token and
   X-Portal-Tenant header, exact Origin, JSON plus X-Portal-Support: 1 on POST.
   GET /api/administration-support/config shows authorized options. POST /config
   chooses BYOK Grok and a budget; POST /credential stores the tenant key
   encrypted; POST /connection tests metadata only, never generation. See
   support-http.cjs for complete request schemas. Metadata access does not
   establish successful generation or pricing. Do not send keys through chat.
7. Only after actual development login, role/RLS, provider metadata, provider
   billing limits, logs, and isolation tests pass, review the exact approved
   model/price and billable dimensions in https://docs.x.ai/. Obtain user
   approval for a bounded paid synthetic generation test. Configure quote
   `{"maxCents":INTEGER,"expiresAt":UNIX_MILLISECONDS}` in policy, using a
   current conservative upper-bound quote covering the entire accepted request
   (32,768 UTF-8 body bytes, up to 2,048 output tokens, possible reasoning and
   all other billable dimensions; no tools); if no defensible bound, leave it
   null. The quote is operator-reviewed, not a provider invoice or assurance.
   Explicitly enable generation in development. POST /run with selected topic,
   approvedProvider grok and saved settings version. The service holds the
   full reservation even on upstream failure. It rejects expired quotes,
   unapproved model/host, platform billing, tool fields, and unknown routes.
   It sends only built-in guide content, not private HOA files or diagnostic
   logs. The existing guide mode is unchanged. Outside-the-portal API usage is
   not controlled. Set generation=no again after the test.

## Remaining work

Actual migration, restricted grants, identity provider, tenant onboarding,
secure frontend login and settings wiring, provider pricing, hosting/edge
configuration and real end-to-end validation. Production public release
requires reviewed independent security tests, production tenant provisioning,
persistent administrator-controlled module activation (initial development
allowlist is operator-controlled), observability, backup and recovery.
The platform-managed plan requires a global payer ledger and operator-owned
credentials; it is intentionally not supported by this development host.

The tests use mock PostgreSQL, synthetic identities/keys and mock xAI responses,
including a loopback HTTP flow with generation disabled and explicitly enabled.
There was no real xAI or PostgreSQL network call.
