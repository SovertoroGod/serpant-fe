# Access / refresh token plan

Status: implementation plan for replacing the single 7-day bearer session with a short-lived access token plus a rotating refresh token.

## Goal and boundaries

Add a standard two-credential session so an expired access token no longer forces a re-login:

- **Access token** — short-lived, signed (HMAC), stateless. Sent as `Authorization: Bearer <token>`. Default TTL comes from the existing `JWT_EXPIRATION_SECONDS` config (currently `3600`).
- **Refresh token** — long-lived, opaque, stored **hashed** at rest, single-use with rotation, bound to a session family with an absolute deadline. Default TTL `REFRESH_TOKEN_TTL_SECONDS` (30 days, new env var with a safe default).
- **Rotation** — every `/refresh` call revokes the presented refresh token and issues a new one in the same family. The absolute family deadline never extends.
- **Reuse detection** — presenting an already-rotated or revoked refresh token revokes the whole family. This is the main protection against stolen refresh tokens.
- **Revocation** — logout revokes the session family, so the refresh token is dead even though the stateless access token stays valid until its short TTL.

No cookie-based session migration, no OAuth provider-token storage, no admin-session changes, no deployment. Admin auth keeps its own opaque 30-minute session and is untouched.

## Current state (evidence)

- `serpant-be/app/services/auth.py`: `create_session_token` / `parse_session_token` sign `email|provider|user_id|issued_at|expires_at` with `SESSION_TTL_SECONDS = 7 days`. No rotation, no revocation, no absolute deadline.
- `serpant-be/app/services/auth_store.py`: `/register`, `/login`, `/me`, `/logout`, `/refresh`, `/link` all use that one token; `/refresh` re-issues the same kind, extending lifetime indefinitely; `/logout` only deletes OAuth provider rows, never the session.
- `serpant-be/app/services/oauth.py`: Google/GitHub callback builds the same session response inline.
- `serpant-be/app/config.py`: `JWT_EXPIRATION_SECONDS` is validated but unused by the session code.
- `serpant-fe/src/features/auth`: `AuthSession` has a single `token` + `expiresAt`; `session-store.ts` keeps it in memory; `auth-queries.ts` treats any `401` from `/me` as "sign out". `auth-client.ts` never calls `/refresh`.
- Tests exist for the current shape: `serpant-be/tests/test_google_oauth.py`, `serpant-be/tests/test_admin_cards.py`, `serpant-fe/src/features/auth/{api,model}/*.test.ts`.

## Wire contract

### Token pair response

Returned by `/register`, `/login`, `/refresh`, OAuth callback, `/link`:

```json
{
  "status": "ok",
  "token_type": "Bearer",
  "user_id": 7,
  "email": "ash@example.com",
  "provider": "local",
  "provider_id": "",
  "access_token": "...",
  "access_expires_at": 1800000900,
  "access_expires_in": 3600,
  "refresh_token": "...",
  "refresh_expires_at": 1802592000,
  "refresh_expires_in": 2592000,
  "session_token": "<same as access_token>",
  "expires_at": "<same as access_expires_at>",
  "expires_in": "<same as access_expires_in>"
}
```

The legacy `session_token` / `expires_at` / `expires_in` aliases stay for the duration of this stage so existing tests and any not-yet-migrated caller keep working. New clients must read the explicit `access_*` / `refresh_*` fields.

### Endpoints

| Method/path | Request | Success | Failure |
| --- | --- | --- | --- |
| POST /register | email, password, username, provider: local | 201 token pair | 400/409 |
| POST /login | email, password, provider: local | 200 token pair | 401 |
| GET /me | `Authorization: Bearer <access>` | user object | 401 `invalid_token` |
| POST /refresh | JSON `{ "refresh_token": "..." }` | 200 new token pair | 401 `invalid_refresh_token` |
| POST /logout | JSON `{ "refresh_token": "..." }`, optional bearer access | 200 `{status, message}` | 200/401 |
| POST /logout-oauth | Bearer access + optional refresh | 200 | 401 |
| OAuth callbacks | unchanged | 200 token pair | 4xx |

`/refresh` must never accept an access token as the refresh credential, and `/me` must never accept a refresh token. Tokens carry an explicit kind (`access`) and the refresh token is opaque random bytes, so the two cannot be confused.

### Storage

New table `auth_refresh_token`:

| Column | Type | Notes |
| --- | --- | --- |
| id | integer PK | |
| user_id | integer FK user.id | |
| session_id | text | family id shared by every rotation |
| token_hash | text unique | SHA-256 of the raw token; raw is never stored |
| created_at | real | issue time |
| expires_at | real | fixed absolute family deadline |
| rotated_at | real null | set when consumed |
| revoked_at | real null | set on logout / reuse / family revoke |

Indexes on `session_id` and `user_id`. Rows are created in `app/services/__init__.py::init_db` alongside the existing tables and mirrored as a model in `auth.py` (same duplication pattern as `OAuthAccessToken`).

## Implementation checklist

### Backend

- [ ] `auth.py`: add `ACCESS_TOKEN_TTL_SECONDS` / `REFRESH_TOKEN_TTL_SECONDS` defaults and `access_ttl_seconds()` / `refresh_ttl_seconds()` reading `current_app.config` (`JWT_EXPIRATION_SECONDS`, `REFRESH_TOKEN_TTL_SECONDS`).
- [ ] `auth.py`: extract `_sign/verify` into access-token functions with a `kind|email|provider|user_id|iat|exp|session_id` payload; unknown/legacy payloads are rejected. Keep `create_session_token` / `parse_session_token` as deprecated aliases to the access token so existing imports and tests still hold.
- [ ] `auth.py`: add `create_refresh_token`, `rotate_refresh_token`, `revoke_refresh_token`, `revoke_user_refresh_tokens`; `issue_token_pair(user)` returns both credentials plus expiries.
- [ ] `auth.py`: rotation preserves the family `expires_at`, marks `rotated_at`, and revokes the family on reuse, unknown user, or revoked/expired token.
- [ ] `services/__init__.py`: create the `auth_refresh_token` table and model.
- [ ] `config.py`: add `REFRESH_TOKEN_TTL_SECONDS` (default 2592000) and validate it as a positive integer; document it in `.env.example` if present.
- [ ] `auth_store.py`: register/login/link use `issue_token_pair`; `/me` uses the access token; `/refresh` rotates; `/logout` revokes the family (refresh token in body) or all user families (access token only) and still returns success.
- [ ] `oauth.py`: callback uses `issue_token_pair` instead of hand-built fields.
- [ ] Tests: token pair shape, `/me` accepts only access tokens, `/refresh` rotates, old refresh rejected, reuse revokes the family, expiry of both credentials, logout revocation, no raw refresh token stored.
- [ ] Keep existing auth/OAuth/admin tests green (legacy aliases must keep `/me` and admin rejection assertions valid).

### Frontend

- [ ] `auth-types.ts`: extend `AuthSession` with `refreshToken`, `refreshExpiresAt`; rename the access credential to `accessToken` in the wire type while the store keeps its existing `token` slot as the access token to avoid a wide rename.
- [ ] `auth-client.ts`: parse explicit `access_token` / `refresh_token` / `*_expires_at` with legacy fallback; add `refresh(refreshToken)` → `POST /refresh`; send the refresh token in the logout body.
- [ ] `session-store.ts`: hold `refreshToken` and `refreshExpiresAt` in memory only; add `applyRefreshedSession` that swaps credentials **without** dropping `authenticated` status; clear everything on sign-out.
- [ ] `auth-queries.ts`: single-flight `refreshSession()` (one in-flight refresh shared by all callers); `/me` retries exactly once after a 401 using the refreshed access token; a failed refresh clears the session; logout sends the refresh token.
- [ ] Proactive refresh: schedule a refresh shortly before `accessExpiresAt` so requests rarely hit a 401; never schedule past `refreshExpiresAt`; cancel on sign-out.
- [ ] Stale-response guards: a refresh that started under an older refresh token must not overwrite a newer session; reuse the existing token-equality checks.
- [ ] Update existing tests (`auth-client`, `auth-queries`, `session-store`) for the new wire shape and add: refresh rotation, single-flight concurrency, retry-after-401, refresh failure sign-out, logout with refresh token.

### Verification

- [ ] `cd serpant-be && make test` (or `pytest`) and `make lint`.
- [ ] `cd serpant-fe && npm test && npm run build`.
- [ ] Manual (user-run servers): login → `/me` OK; wait for access expiry or force it → next request refreshes silently; logout → old refresh token rejected.

## Explicit non-goals

- Multi-device session management UI (logout-all exists only as a side effect of access-token-only logout).
- Persistent login across reloads; credentials stay memory-only.
- Refresh-token theft hardware binding, DPoP, or token binding beyond family reuse detection.
- Revoking already-issued stateless access tokens before expiry (short TTL is the mitigation).
