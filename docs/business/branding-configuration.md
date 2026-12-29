# CommunityPortal branding configuration (preview)

CommunityPortal remains the working platform name. Civora is a future candidate name, not a deployment change. No schema changes, tenant migration, new permissions or AI configuration are part of this change.

The existing deployed bundle already contained an Admin branding page; this change extends it and mirrors the branding feature in React source without replacing the bundle's other features. The two application versions have pre-existing differences unrelated to branding.

## Use in a disposable local/staging copy

1. Sign in as an existing full administrator; open **Admin branding**. Resident, operations-admin, and read-only admin accounts must not see or use the branding panel.
2. Set community name, platform display name, subtitle, logo, theme preset, overview content, configurable navigation labels and optional footer text. Preview; save. The CommunityPortal default and legacy saved branding values are preserved. Reset defaults returns to the original product/community branding.
3. Reload and check the login screen, sidebar, tab title, homepage, navigation, footer and results. Confirm a blank footer remains hidden.
4. Use a clean test browser profile and synthetic data. Validate narrow mobile screens, failed/invalid logo input, changing themes twice, save/reset and restricted admin accounts.
5. HTTPS logo URL, same-site absolute path, or bounded PNG/JPEG/GIF/WebP base64 input only. Legacy HTTP, protocol-relative, SVG data or oversized logo strings will not render; use a trusted approved logo instead. External logo images may disclose client IP to their host, so prefer a trusted same-site asset.

## Scope and limits

This is presentation-only configuration persisted to the existing `cp_branding_settings` browser storage key. No shared data sync or schema changes. A full-administrator UI check is not a trusted server authorization boundary; current app identity/storage are browser-controlled. Do not present this as secure, shared, tenant-wide branding. Production needs verified server-side authentication, roles, tenant-scoped branding API and persistence, safe file hosting, audit history and entitlements. Module activation and arbitrary page editing remain future requirements; hiding a label never changes access rights. No live data or keys were used.

## Validation

```sh
node --check app.js
node --test scripts/branding.test.cjs
```

Six focused tests check the standalone/source configuration defaults, supported fields, unknown-key exclusion, safe logo validation, and role gate. Full build, lint, browser/mobile acceptance and backend security are additional release gates, not established by unit checks.
