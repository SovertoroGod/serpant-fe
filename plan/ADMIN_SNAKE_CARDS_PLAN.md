# Stage: Admin login and six-card content management

## Status and scope

Planning only. No admin feature, migration, account, or endpoint has been implemented by this document. All implementation and verification checkboxes below remain open.

Deliver one complete stage: an administrator signs in at `/admin/login` using email and password, adds or edits information for the six existing snake cards, and saved information appears on the public homepage.

The user runs all commands, migrations, tests, builds, and servers. Do not deploy, commit, change hosting settings, or modify the original dataset or model artifacts in this stage.

## Current implementation constraints

- Actual authentication uses the singular SQLAlchemy `user` table. It does not currently contain an admin role.
- `app/schema.sql` also declares a legacy plural `users` table with a `role` column. That column is not authoritative for the current login system. Do not grant access based on it.
- `app/services/__init__.py` and `app/services/auth.py` contain overlapping auth model/extension definitions. Trace their runtime initialization before adding models; use the extension backing existing authentication, not a third SQLAlchemy instance.
- Legacy `cards` and `snakes` tables already exist. Preserve their records; do not drop tables or assume they are empty.
- Homepage cards currently come from `src/features/home/data/species.ts` rather than an API.
- Ordinary user sessions are memory-only bearer credentials. Existing ordinary logout does not establish revocation of all signed bearer tokens. Admin access needs a separately revocable session, not just possession of a normal user token.

## Decisions for this stage

- Add an `admins` membership table linked to the real `user.id`; do not duplicate passwords in a separate admin identity database.
- An active membership grants the admin role. Normal users have no such membership. Expose `role: "admin"` in the admin identity response after backend verification.
- Admin login is independent from regular login and Google OAuth. A regular session, including one belonging to an administrator, cannot directly authorize admin API calls.
- Admin accounts must be local email/password identities. There is no public admin registration, Google button, or web-based role-grant screen.
- Manage exactly six canonical card slots. “Add” means filling a missing slot, not adding a seventh classifier label. Existing slots can be edited but not deleted in this stage.
- Editable content: common name, scientific display name, description, habitat, and safe-coexistence guidance. Canonical labels, order, venom classification, and current illustrations are read-only in this stage.
- No image uploads, arbitrary image URLs, rich HTML, translation workflow, draft publishing, or first-aid CMS. Keep existing illustrations and the generated-image disclaimer.

## 1. Persistence and non-destructive setup

### Proposed tables

`admins`

| Column | Rule |
| --- | --- |
| `id` | Integer primary key |
| `user_id` | Required unique foreign key to singular `user.id` |
| `is_active` | Required boolean, default true |
| `created_at` | Required UTC timestamp |

`admin_sessions`

| Column | Rule |
| --- | --- |
| `id` | Integer primary key |
| `admin_id` | Required foreign key to `admins.id` |
| `token_hash` | Required unique SHA-256 digest; never store the raw token |
| `created_at` | Required UTC timestamp |
| `expires_at` | Required UTC timestamp; 30 minutes after login |
| `revoked_at` | Nullable UTC timestamp |

Generate an opaque token from at least 32 cryptographically random bytes. Return it once after successful admin login. Check expiry, revocation, active membership, and the linked local user on every authenticated admin request. Use server time for authorization; do not add automatic refresh in this stage.

`snake_cards`

| Column | Rule |
| --- | --- |
| `label` | Primary key, constrained to the six labels listed below |
| `common_name` | Required plain text, 1–100 characters |
| `scientific_name` | Required plain text, 1–160 characters |
| `description` | Required plain text, 1–2,000 characters |
| `habitat` | Required plain text, 1–1,000 characters |
| `coexistence` | Required plain text, 1–1,500 characters |
| `updated_by_admin_id` | Nullable foreign key to `admins.id`; null for initial seed |
| `created_at`, `updated_at` | Required UTC timestamps |

This dedicated table is the new homepage content source. It does not repurpose or overwrite legacy `cards` or `snakes` records. Scientific display names are not unique identity keys.

Fixed labels and presentation order:

1. `banded_krait`
2. `burmese_python`
3. `cobra`
4. `oriental_rat_snake`
5. `reticulated_python`
6. `russell_viper`

- [ ] Confirm the runtime auth extension, physical database location, and existing tables without printing credentials or `.env` contents.
- [ ] Add the new tables using an explicit, repeatable setup command after auth table initialization; preserve all existing tables and rows.
- [ ] Enable and test foreign-key enforcement on the connection actually used for these writes, not only the legacy sqlite3 connection.
- [ ] Seed the six slots from the current frontend text, inserting missing rows only. Re-running setup must never overwrite admin edits.
- [ ] Back up the existing database before the user runs setup; verify existing accounts and OAuth state storage still work afterward.

## 2. Administrator provisioning

Proposed CLI: `flask --app wsgi:app admin-create`.

- Prompt interactively for email and password confirmation when creating a new local identity. Use the existing password hashing/verification implementation and password policy; never accept passwords as command-line arguments or log them.
- For an existing local email, require explicit operator confirmation before granting membership. Do not reset that account’s password as a side effect.
- Reject an email already owned by an OAuth-only identity; do not silently link providers or convert an OAuth account to local authentication.
- Repeated provisioning must not create duplicate identities or memberships.
- Provide a paired `admin-disable` CLI action that deactivates membership and revokes its admin sessions, without deleting the user account or card content.

- [ ] Implement operator-only provisioning and disabling commands; no public grant endpoint or seeded/default administrator password.
- [ ] Ensure ordinary registration, login, OAuth callbacks, and account-linking operations cannot create memberships or mint admin sessions.
- [ ] Reject unexpected role/membership fields in admin API input rather than mass-assigning request objects to database models.

## 3. Backend API and authorization

Paths below are relative to the configured backend base URL, not frontend routes.

| Method and endpoint | Access | Contract |
| --- | --- | --- |
| `POST /admin/auth/login` | Public, rate-limited | Email/password only; returns opaque session token, expiry, and verified admin identity |
| `GET /admin/auth/me` | Admin bearer | Returns `{ id, email, role: "admin" }` for the active session |
| `POST /admin/auth/logout` | Admin bearer | Revokes the current admin session and returns success |
| `GET /species-cards` | Public | Returns saved cards in fixed order, with canonical read-only metadata |
| `GET /admin/species-cards` | Admin bearer | Returns six slots, explicitly marking any missing content |
| `PUT /admin/species-cards/<label>` | Admin bearer | Validates and atomically creates/replaces editable content for one allowed slot |

Login response shape: `{ session_token, expires_at, admin: { id, email, role } }`. Use Unix seconds for `expires_at`, consistent with existing auth responses. `admin.id` means the membership ID, not the ordinary user ID.

Public response shape: `{ cards: [...] }`. Each card includes `label`, editable fields, `venomous`, `art_index`, and `updated_at`. The backend owns the fixed label-to-order/art/venom mapping; admin requests cannot change it. The admin list uses the same shape with a `content: null` state for an unfilled slot rather than invented text.

- [ ] Use one backend authorization helper for every protected admin endpoint; frontend route guards alone never authorize a write.
- [ ] Verify password plus active admin membership during admin login. Return the same generic `401` message for incorrect password, unknown email, inactive membership, and a non-admin account.
- [ ] Return `401` for missing, invalid, expired, or revoked admin credentials; return `403` when a valid session no longer has an active admin/local identity.
- [ ] Apply server-side login throttling by normalized account and client address, with generic `429` responses. Use storage appropriate to the deployed worker model; do not rely on a per-process dictionary as production protection.
- [ ] Return `400` for invalid JSON, unknown fields, wrong types, blank/oversized text, and an unsupported label. Apply a small request-body size limit.
- [ ] Trim text, preserve meaningful line breaks, store/render plain text, and use parameterized ORM/database operations.
- [ ] Use `Cache-Control: no-store` for admin/auth responses. Keep tokens out of URLs, logs, analytics, and error messages.
- [ ] Preserve explicit CORS origins and bearer-based requests; do not enable wildcard credentialed CORS. Production transport requires HTTPS.
- [ ] Make logout revocation immediate. Retain an actionable retry state if server revocation fails; do not claim the server session was revoked when only local state was cleared.
- [ ] Keep first-aid guidance and general safety warnings outside editable content. Preserve the cobra/category and Russell’s-viper ambiguity notes in read-only UI so edits cannot remove those caveats.

## 4. Frontend admin workflow

### Routes and state

- `/admin/login`: simple branded form with email, password, an in-field visibility toggle, submit button, and generic error state. No Google sign-in or registration link; no large auth illustration panel is required.
- `/admin`: redirect verified administrators to `/admin/snakes`.
- `/admin/snakes`: six fixed slots with names, completion status, and edit actions.
- `/admin/snakes/$label`: form for the five editable fields, read-only canonical details, save/cancel controls, validation, and save feedback.
- After login, verify `/admin/auth/me` before rendering protected content. Permit return destinations only within the recognized admin routes.
- A reload deliberately returns to admin login because the credential is memory-only. Ordinary user authentication remains independent.

Suggested file ownership:

- `src/features/admin/api/`: admin auth and card operations, query keys, mutations.
- `src/features/admin/model/`: admin types and isolated memory-only session store.
- `src/features/admin/pages/`: simple login, six-slot listing, and editor.
- `src/features/home/api/`: public species-card transport and query options.
- `src/app/router.tsx`: route composition and frontend access guards.
- `src/features/home/components/species-guide.tsx`: API-backed display with existing search/filter/details behavior.
- `src/features/home/data/species.ts`: remove editable hardcoded content after migration; retain only genuinely needed presentation constants/types, not a competing content source.

Backend files should follow the existing route/service registration structure, with focused admin authentication/content modules and colocated backend tests. Limit changes to existing auth plumbing to the registration/model wiring required by this feature.

- [ ] Keep server data in TanStack Query and only the admin credential/session lifecycle in its dedicated Zustand store. Do not persist admin credentials in localStorage or sessionStorage.
- [ ] Cancel and remove private admin queries on logout/expiry; ignore responses from an obsolete session. Do not clear the ordinary user session as a side effect.
- [ ] Treat `/me` network failures as verification failures with retry, not successful authorization. Clear admin credentials on definitive `401`/`403` responses.
- [ ] Implement forms with accessible labels, disabled pending states, field errors, keyboard focus handling, and responsive layout using existing semantic tokens.
- [ ] Keep unsaved values on validation/network errors; cancel discards unsaved edits and returns to the list. Warn before navigation that would lose edits.
- [ ] After save, update/invalidate admin and public card queries so the same browser sees the saved content immediately. Refetch public cards on mount/focus; live cross-browser updates are not part of this stage.
- [ ] Replace the homepage static data import with the public query. Preserve search, venom filters, expandable details, illustrations, and safety caveats.
- [ ] Provide explicit initial loading, retryable error, missing-content, and no-search-results states. Do not silently show old hardcoded content when the API fails.
- [ ] Leave homepage knowledge, conservation, first aid, ordinary account pages, and prediction status unchanged.

## 5. Verification checklist

### Backend tests

- [ ] Setup is repeatable, preserves legacy records and user accounts, and does not overwrite edited card text.
- [ ] Provisioning creates/reuses local identities safely; rejects OAuth-only collisions; disabling revokes access.
- [ ] Valid administrator login succeeds; ordinary users and invalid credentials fail generically; throttling returns `429`.
- [ ] Ordinary signed user tokens, OAuth tokens, forged tokens, expired admin tokens, and revoked admin tokens cannot read private data or write cards.
- [ ] Removing/deactivating membership immediately prevents existing sessions from writing; logout prevents token reuse.
- [ ] Public reads need no token; every write requires admin authorization.
- [ ] Each of the six labels can be filled/updated; a seventh label and attempts to alter read-only metadata are rejected.
- [ ] Invalid payloads fail without partial writes; HTML-like text stays inert text; response bodies/logs never expose password hashes or stored token hashes.
- [ ] Existing local and Google auth regression tests pass.

### Frontend and browser checks

- [ ] Direct admin deep links require admin verification, including while a normal user is signed in.
- [ ] Admin login contains only email/password authentication; password visibility and keyboard submission work.
- [ ] Login → six-slot list → edit → save → homepage shows the saved content, including after a reload/refetch.
- [ ] Missing slot → add content succeeds without adding a new classifier label.
- [ ] Empty fields, length limits, server rejection, network failure, cancel, and unsaved-navigation warning behave correctly.
- [ ] Logout/expiry removes private content and cannot be undone by late responses or browser back navigation.
- [ ] Homepage filters/search/details and ordinary login/register/Google navigation still work.
- [ ] Loading, unavailable API, empty search, narrow mobile layout, keyboard focus, console/network errors, and image display are checked in the browser.
- [ ] Tests, TypeScript build, and browser checks are actually completed before calling implementation verified.

## User-run commands after implementation

These are future verification/setup instructions, not commands executed during planning. Run from the named application directory with its existing environment configured. Review the database location and create a backup before setup.

From `serpant-be/`, after the proposed CLI commands exist:

```bash
.venv/bin/python -m flask --app wsgi:app admin-init
.venv/bin/python -m flask --app wsgi:app admin-create
make test
make lint
make run
```

`admin-init` creates the new tables and inserts missing card seeds only. `admin-create` prompts interactively; it must not echo passwords. For removal of admin access, the proposed command is `.venv/bin/python -m flask --app wsgi:app admin-disable`, with interactive account confirmation. None of these three admin CLI commands exists yet.

From `serpant-fe/`, in a separate terminal:

```bash
npm test
npm run build
npm run dev
```

Use backend port `5000` and frontend port `5173`. Install dependencies only if implementation changes require them, with the user running the supplied command. No hosting/deployment commands belong to this stage.

## Completion gate

- [ ] An operator-provisioned administrator can sign in at `/admin/login` with email/password only.
- [ ] Backend authorization prevents ordinary users from managing cards regardless of URL or request construction.
- [ ] Admins can fill and edit all six card slots, with database persistence and public homepage integration.
- [ ] The model’s six labels/order, existing user accounts, unrelated legacy data, and safety disclaimers remain intact.
- [ ] User-run verification results and browser checks are reviewed; any unverified items are reported explicitly.

Out of scope: prediction integration, model training/evaluation, deployment, public admin signup, administrator-management UI, password recovery, image upload, additional species, and a general-purpose CMS.
