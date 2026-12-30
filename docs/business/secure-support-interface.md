# Administrator live-support interface

The existing public AI Support dialog continues to show free standard guides.
It now includes a setup checklist. It does not accept keys, collect passwords,
send requests, or infer secure permissions from the legacy browser admin roster.

The React SecureSupportPanel and SupportSettings prepare the real configuration
screen for a separate authenticated development frontend. They are deliberately
not mounted into the legacy public App or deployed in this PR. This repository's
current static deployment does not supply real OAuth login or an approved test
origin. Never wire the legacy browser admin flag, resident names, local storage,
or a manually pasted token to the secure panel.

## Secure integration

After completing the development-host prerequisites in live-support-development.md,
wire the panel inside the real authorization-code + PKCE login flow with verified
identity, MFA, tenant membership and logout. Example props (not credentials):

- apiOrigin: exact HTTPS development backend origin from trusted deployment config.
- frontendOrigin: exact separate HTTPS development frontend origin.
- session: verified in-memory session ID and selected HOA tenant ID, or null.
- getSession: stable function returning the current verified session ID, tenant ID
  and short-lived access token from the identity integration, or null. Never
  persist tokens in the browser or permit arbitrary origins. Use a distinct
  session ID for each login, even for the same user.

The panel remounts when identity session, tenant or origin changes and disposes
in-flight HTTP requests on unmount. The client checks that the active session
and tenant still match before sending and delivering a response. It constrains
requests to the configured support API, omits cookies, disables redirects and
cache, bounds response bodies, strips unneeded response fields and returns fixed
errors. React renders response content as text. It does not grant server access;
the backend authorizes every request. Aborting the browser request does not
undo a provider request or charge already made.

## Administrator workflow

1. Sign in securely, open AI Support Settings, select Standard or HOA-managed AI.
   Platform-managed billing appears disabled unless explicitly supported by the
   server; the current development host supports Grok BYOK only.
2. Choose an approved provider/model supplied by the API, enter the monthly
   reservation budget, save versioned settings.
3. Add/replace the API key in the write-only password input after saving the
   selected provider. The input clears on submission/plan changes/unmount.
   No code intentionally stores the value in browser persistence or React state.
   Browser/password-manager behavior is outside this component's control.
4. Test connection. Metadata accessibility does not establish live generation or
   billing. The API's generationEnabled field reflects the development host's
   module and current quote/enablement gate, not valid key, remaining budget,
   live provider availability or actual account spending limits.
5. Select the support topic, explicitly approve sending only built-in guide
   content to the provider, and request advisory guidance. The UI requires a
   saved configuration, a successful metadata test in this session, the backend
   readiness flag and consent each time. The backend independently enforces
   identity, module, quote, credential, budget and request limits. No private HOA
   record or free-form question is submitted. Review the evidence-backed advice;
   it cannot execute changes. The user can refresh settings before retrying.
6. Remove/replace the tenant credential if needed. Never paste it in chat, public
   portal, database URL or client source.

## Verification and limitations

Local tests cover the secure HTTP client, session switching and disposal, payload
and response shape, safe origin rejection, no public credential input, topic
catalogue parity and the mock development host readiness flag. The React source
was prepared but is not built or mounted on the public portal; no actual browser
render, mobile interaction, real OAuth, database or Grok provider test has been
performed. Build and test the secure React frontend on tablet and phone before
release. No database migrations, infrastructure or billing are activated by
this PR. Falling Waters is unchanged.
