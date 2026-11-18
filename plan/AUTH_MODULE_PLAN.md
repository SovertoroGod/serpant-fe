# Auth module — frontend integration stage

Status: planned only. Architecture foundation exists; auth screens, session migration and browser integration are not implemented by this document.

## Goal and boundaries

Deliver working email/password registration, login, current-user validation, protected navigation and logout using the existing Flask backend. Teal styling follows `FRONTEND_ARCHITECTURE.md`. Google/GitHub flow remains conditional on verified provider setup and secure callback behavior; do not display nonfunctional social buttons.

No backend rewrite, model training, prediction integration, unrelated CRUD, admin-role invention or deployment is authorized. Backend blockers must be reported rather than hidden by fake frontend success. The user runs commands and starts servers.

## Current evidence, not historical assumptions

Frontend already has `src/auth.ts`, `src/auth.test.ts`, and `src/useAuth.tsx`. Preserve useful validation, error parsing and request cancellation behavior while migrating; do not blindly build a second client.

Current backend `app/__init__.py` calls `register_auth_routes` and `register_oauth_routes`. `app/services/auth_store.py` now accepts `username` (with a display_name fallback) and uses blueprint `add_url_rule`. Historical findings about unregistered routes must not be assumed still current. Runtime correctness and token security still require tests; source presence alone does not prove working authentication.

### Current wire contract to verify before implementation

| Method/path | Request | Success |
| --- | --- | --- |
| POST /register | email, password, username, provider: local | 201 session response |
| POST /login | email, password, provider: local | 200 session response |
| GET /me | Authorization: Bearer token | user object |
| POST /refresh | Authorization: Bearer token | replacement session response |
| POST /logout | Authorization: Bearer token | status/message |
| GET /oauth/google/login or /oauth/github/login | provider configuration required | provider redirect |
| GET or POST /oauth/<provider>/callback | state and code per backend handler | session response |

Session fields: `user_id`, `email`, `provider`, `provider_id`, `session_token`, `expires_at` (Unix seconds), `expires_in`. User fields: `id`, `email`, `provider`, `provider_id`, `display_name`, `created_at`, `updated_at`. Error shape: string `error` and `message`; tolerate safe generic HTTP errors without showing raw server internals.

Registration requires username and at least 10 password characters. Login requires a nonempty password, not registration-length validation. Treat provider identity as server-verified; do not allow users to claim Google/GitHub identities through a local registration form. Account linking and `/logout-oauth` are outside the initial local-auth UI.

## Target feature structure

Create only files needed by the implementation:

```text
src/features/auth/
  api/auth-client.ts             Transport and runtime response validation
  api/auth-queries.ts            Current-user query and mutations
  model/auth-types.ts           Wire/domain types
  model/session-store.ts        In-memory credential and auth lifecycle
  model/auth-validation.ts      Form validation
  components/auth-form.tsx      Shared form elements only if actually reused
  pages/login-page.tsx
  pages/register-page.tsx
  pages/account-page.tsx
  tests colocated with subjects
src/shared/api/                 Shared config/transport extracted from existing api.ts when needed
src/app/router.tsx              Public/guest/protected routes and redirects
src/app/providers.tsx           Session/query integration
```

Use Query for `/me` and mutation lifecycles; Zustand owns only credential/lifecycle state. Do not keep independent copies of the user in Context, Query and Zustand. Remove replaced files only after imports/tests are migrated and their behavior is covered.

## Implementation checklist

### 1. Verify backend contract and security gate

- [ ] User lists actual routes and runs backend auth tests. Confirm JSON responses, CORS for the frontend origin, valid login→me flow, expiry, refresh and logout semantics.
- [ ] Verify token signing uses a stable secret, validates expiry server-side, and rejects tampering; never rely on the frontend expiry check for authorization.
- [ ] Confirm logout invalidates server-side sessions or explicitly document any remaining validity. Clearing local storage alone is not server revocation.
- [ ] Confirm registered OAuth provider identity cannot be forged via local register/link inputs.
- [ ] Record any backend blockers and stop the affected flow until fixed separately. Do not copy historical bugs into new assumptions.

### 2. Migrate client and session ownership

- [ ] Move existing client and tests into auth feature boundaries and update imports atomically.
- [ ] Validate session/user JSON types, finite timestamps, IDs and provider values at the HTTP boundary.
- [ ] Use an in-memory bearer credential store for the first integration; do not persist tokens/passwords with Zustand persist or localStorage. Reload signs the user out unless a separately approved secure persistent-session mechanism exists.
- [ ] Remove the old persisted session key during migration so stale credentials are not restored. Preserve other unrelated storage.
- [ ] If persistent login is required later, coordinate HttpOnly/Secure cookies and CSRF/CORS support with backend changes instead of pretending the current bearer API supports it.
- [ ] Keep `credentials: omit` for current bearer requests. Never expose credentials in URLs, logs, analytics, UI errors or devtools persistence.
- [ ] Model lifecycle as checking, authenticated, unauthenticated and verification-error. Stored/session-response data alone must not mark the user fully verified.
- [ ] After login/register, validate `/me` before entering protected routes. A temporary network failure is not proof of authentication or definite invalid credentials.
- [ ] On 401 clear the credential, cancel user-bound queries and remove private cached data. Prevent late responses from an old session repopulating cache.
- [ ] Refresh only under verified backend expiry/rotation semantics; avoid parallel refresh requests and retry loops. Do not automatically retry credential mutations.
- [ ] Logout clears credential and private caches even when server logout fails; report that server revocation could not be confirmed rather than silently claiming it.

### 3. Routes and teal auth UI

- [ ] Add `/login`, `/register`, and a protected `/account` route using TanStack Router. Keep overview/health public.
- [ ] Protected navigation waits for validation; never flash private data first. Route guards are UX only—backend authorization remains mandatory.
- [ ] Validate return destinations as internal allowlisted paths; reject external/protocol-relative redirects.
- [ ] Redirect authenticated users away from guest-only forms after verification.
- [ ] Build labeled email/username/password inputs with correct autocomplete, show/hide password, inline errors and accessible error summaries.
- [ ] Keep passwords in component state only; clear on success/unmount and never put them in Query keys, Zustand or browser storage.
- [ ] Prevent duplicate submissions, handle 400/401/409/429/network/timeout/5xx states, and preserve non-secret form values for retry.
- [ ] Use shared Button and semantic teal tokens, visible focus, status announcements, responsive layouts and 44px touch targets.
- [ ] Do not show password-reset, email-verification or social-login links until corresponding backend functionality is verified.

### 4. Conditional OAuth follow-up

- [ ] Verify current backend redirect URI, state/PKCE generation, one-time state consumption, identity verification and callback response in a controlled environment.
- [ ] Agree a real browser completion contract: current backend JSON callback does not automatically deliver a session to a React callback route. Do not invent a working redirect or put session tokens in query strings.
- [ ] Keep OAuth client secrets server-only and validate callback state/origin. Enable provider UI only after end-to-end tests pass.
- [ ] Leave provider linking as a separate authenticated feature unless explicitly requested.

### 5. Verification and completion

- [ ] Preserve and migrate existing auth client tests; update expectations intentionally for in-memory credential policy.
- [ ] Add tests for payloads, malformed JSON, finite expiry, 401 cleanup, refresh concurrency, logout failure, stale requests and unsafe redirects.
- [ ] Add React Testing Library/jsdom component tests for field validation, loading, duplicate submission, accessible feedback and protected-route behavior; user installs these test dependencies when implementation requires them.
- [ ] User runs frontend tests/build and backend tests; record actual results rather than predicted passes.
- [ ] With user-started servers, verify real registration→me→account→logout→protected-route rejection; repeat with invalid credentials, duplicate email, expiry and backend outage.
- [ ] Verify keyboard navigation, mobile layout, browser console/network, and existing overview health behavior.
- [ ] Mark OAuth complete only with configured provider/browser evidence; otherwise explicitly defer it.
- [ ] Mark the stage complete only when real local auth works. Production release still needs rate limiting, secure transport, session policy review and deployment checks.

## User-run commands

Backend contract and tests:

```bash
cd /Users/renn/Desktop/you-know-who/serpantsnap-v2/serpant-be
source .venv/bin/activate
flask --app app:create_app routes
make test
make lint
flask --app app:create_app run --port 5000
```

Frontend foundation, then repeat tests after auth implementation:

```bash
cd /Users/renn/Desktop/you-know-who/serpantsnap-v2/serpant-fe
npm install
npm test
npm run build
npm run dev
```

Use the existing public API-origin configuration and configured frontend CORS origin. Report port conflicts; do not silently switch backend port 5000. Do not expose `.env` secrets in reports.
