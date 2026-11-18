# Future features and production-readiness plan

Planning baseline: 2026-11-18. Status: documentation only; none of the work below is approved as executed or verified by this document.

## 1. Purpose and how to follow this file

This file defines six separately verifiable stages:

1. Finalize the existing MobileNetV2 model and evaluate the frozen candidate once.
2. Review and harden production security foundations.
3. Add secure email-based password reset.
4. Add private, optional prediction history.
5. Add administrator uploads for snake-card images.
6. Add English/Burmese localization and reviewed Burmese educational content.

Finish a stage's prerequisites, implementation, and verification before marking it complete. Do not treat unchecked boxes in older plans as current evidence: recheck files, reports, and test results at the start of each stage.

### Relationship to existing plans

- `ADMIN_SNAKE_CARDS_PLAN.md` defines basic admin membership, separate admin login, and the fixed six editable cards. Implement that foundation before image uploads or translated admin content.
- `PREDICTION_MODULE_PLAN.md` defines basic inference and the upload/results UI. Implement it before history. Public prediction remains available without an account.
- `../../plan/MOBILENETV2_WEBSITE_READINESS_PLAN.md` defines model selection/freeze, final evaluation, and integration. Stage 1 here expands its selection/evaluation gates; it does not authorize a second final evaluation.
- These future stages explicitly extend the earlier exclusions of history, image upload, and localization. They do not change classifier labels or authorize retraining.
- A final security review must be repeated after stages 3–6: completing the security foundation early does not certify code written afterward.

### Recommended sequence

```text
Model finalization ───────────────► basic prediction ───► private history
Security foundations ────────────► password reset
Security + basic admin cards ────► admin image uploads
Stable public/auth/admin screens + basic admin cards ─► Burmese localization
All enabled features ────────────► final security/functional review ─► separate deployment approval
```

Security groundwork and model finalization can progress independently. Localization architecture can start earlier, but final translation/visual QA should use stable screens and API contracts.

### Rules applying to every stage

- Only the user runs commands, installations, migrations, tests, servers, and real evaluations. Future assistants should edit only the authorized stage and provide exact commands afterward.
- No commits, pushes, hosting/permission changes, paid services, outbound production email, or deployment are authorized by this planning request.
- Do not expose `.env`, credentials, reset links, session tokens, private history, or uploaded user images.
- Preserve original `dataset/`, accepted clean splits, and immutable model exports. Never add user uploads to training automatically.
- Back up the actual database and media before migrations. Use versioned, repeatable migrations with explicit rollback/recovery instructions; `CREATE TABLE IF NOT EXISTS` does not add columns to existing tables.
- Rehearse migration and restore on a local copy. Do not overwrite the live database to test restoration.
- Add only required dependencies, using the project's lock workflow after review. Do not run `make setup` against an existing ML environment blindly: its synchronization can remove packages absent from the selected lock.
- Keep frontend port `5173` and backend port `5000`. Report conflicts rather than changing ports silently.

## 2. Current evidence and important constraints

### Model

- Bundle: `serpant-be/models/mobilenetv2-clean/`, containing model, ordered labels, metadata, preprocessing, config, and reload-parity evidence.
- Metadata threshold: `0.4586234390735627`, selected on validation, not test.
- Model metadata checksum: `7cd790f21f5a54a9fcb84b1c815c5c0362c117aa6f1ef6918bbf0cfcd91eb2a5`. This is the recorded expected checksum, not a new checksum verification performed for this plan.
- Validation report: `serpant-be/results/mobilenetv2-clean/validation.json`, 170 examples; accuracy approximately 88.82%, macro F1 0.889, coverage 95.29%, accepted accuracy 91.98%. These are validation statistics, not final-test results or clinical guarantees.
- Eight validation examples were rejected. Burmese-python recall is approximately 78.26%; review all per-class metrics rather than only headline accuracy.
- No final-test report was found in the inspected model results directory. Check alternate report locations and prior execution history before deciding that evaluation has never happened.

### Application

- Actual auth identity is singular `user`, not the legacy plural `users` table. The legacy `users.role` must not authorize access.
- `app/services/__init__.py` and `app/services/auth.py` define separate SQLAlchemy extensions and overlapping model classes. Establish one authoritative runtime model set before adding more identity-related tables.
- `app/services/auth.py` currently signs custom bearer tokens, has a fallback signing key, and uses a seven-day constant separate from the configuration's `JWT_EXPIRATION_SECONDS`.
- `auth_store.py` logout removes OAuth token records but does not establish individual signed-token revocation. Its `/link` flow checks an arbitrary token string's presence rather than proving provider ownership through a complete linking transaction. These need remediation, not a declaration of production safety.
- Real Google OAuth uses a browser-bound transaction and backend exchange. Preserve those protections and test them during auth changes.
- Admin-card and prediction-module files are plans, not evidence that those endpoints already exist. Current prediction/cards/snakes/report blueprints remain placeholders in the inspected source.
- No dedicated mail/reset, private-history, media-storage, or localization module was identified. Add real implementations rather than assuming existing infrastructure.
- Base backend requirements do not include every imported auth dependency; review SQLAlchemy/Flask-SQLAlchemy and inference runtime dependencies against lockfiles in a clean test environment.

## Stage 1 — Finalize the model

### Outcome

A selected immutable model/policy bundle, a freeze record, and one preserved held-out evaluation report. Website integration must use that exact bundle and policy.

### 1A. Establish whether final evaluation already occurred

- [ ] Review `models/mobilenetv2-clean/metadata.json`, `preprocessing.json`, `class_names.json`, and `reload_parity.json`.
- [ ] Review `results/mobilenetv2-clean/validation.json`, `threshold.json`, accepted cleanup/audit evidence, and frozen manifests.
- [ ] Check normal and alternate final-report locations and user execution history, including interrupted evaluations. `test_used: false` in export metadata describes export-time state; it cannot prove test has never been used since then.
- [ ] If a final report exists, verify its model/policy/test-manifest association and reuse it. Do not delete or overwrite it to obtain another final result.

### 1B. Validate the serving candidate without using test predictions

- [ ] Verify the recorded model SHA-256 against the actual file.
- [ ] Confirm model input `(None, 224, 224, 3)` and seven outputs agree with metadata and ordered labels.
- [ ] Confirm order: `banded_krait`, `burmese_python`, `cobra`, `oriental_rat_snake`, `reticulated_python`, `russell_viper`, `unknown`.
- [ ] Confirm EXIF transpose, frame zero, RGB conversion, Pillow bilinear resizing, float32 `[0,255]` input, and embedded `x / 127.5 - 1` rescaling. Do not rescale twice.
- [ ] Verify checksum/manifests of the accepted clean data and split assignment, without tuning from test images. Reference the accepted fingerprint `6a6bab85e68ffd51b3f40c557d240cabfeb1960636c3a3fcf328e2dc4522bc89` only after reconfirming the corresponding evidence.
- [ ] Preserve the accepted audit exception for eight cross-split heuristic candidates. Do not relabel this as proof of zero leakage or verified source identity.
- [ ] Run software/preprocessing parity checks on synthetic or approved non-test fixtures first.

### 1C. Freeze policy and release criteria before reading test metrics

- [ ] Review all validation confusion/per-class results, especially errors involving venomous categories, unknown coverage, rejection coverage, and small sample counts.
- [ ] Select MobileNetV2 explicitly; no custom CNN or MobileNetV3 comparison is required for this scope.
- [ ] Preserve the current validation-selected threshold unless a separately recorded validation-only decision changes it before the freeze. A changed policy needs a new immutable policy version; never edit the original export in place.
- [ ] Freeze acceptance as `confidence >= threshold`; below threshold is rejection. An accepted `unknown` is distinct from rejection and does not prove absence of a snake.
- [ ] The project owner must record acceptable raw accuracy, macro F1, critical-category recall, coverage, and accepted accuracy before final-test access. Do not invent medically safe numerical criteria from this small dataset; an informational prototype may require documented limitations rather than a safety claim.
- [ ] Record the release decision rule and consequences of failure. No passing aggregate score can make this a tool for bite-treatment decisions.

Create a future freeze record, for example `serpant-be/results/mobilenetv2-clean/website_freeze.json`, containing:

| Field | Content |
| --- | --- |
| Identity | Run ID, model checksum, bundle location, runtime versions |
| Serving contract | Ordered labels, input/output shape, full preprocessing, exact threshold and comparison |
| Data identity | Clean fingerprint, train/validation/test manifest identities and split counts |
| Selection | Validation metrics, selection rationale, predeclared acceptance criteria |
| Caveats | Audit exceptions, limited unknown coverage, category ambiguity, uncalibrated confidence |
| Approval | Reviewer, date, decision, final-evaluation status |

This record is proposed and should not be created with placeholder approvals or fabricated hashes.

### 1D. Final evaluation, once

Only if no final evaluation has already occurred, the freeze is complete, the 170-example test manifest is confirmed, and software checks pass, the user runs from `serpant-be/`:

```bash
.venv/bin/python -m ml.evaluate \
  --model-dir models/mobilenetv2-clean \
  --split test \
  --final-test
```

- [ ] Confirm the exported configuration resolves to the accepted `dataset-clean` and metadata results directory before running.
- [ ] Do not add `--select-threshold`, change destination to bypass an existing file, or reuse this command as an API smoke test.
- [ ] If interrupted after inference may have started, preserve partial evidence and determine what ran before deciding recovery. Do not blindly retry.
- [ ] Preserve the final report and associate it with the frozen bundle/test identity. Report per-class results, raw accuracy, macro F1, coverage, rejected count, accepted accuracy, and sample counts separately.
- [ ] Compare only against predeclared criteria. If unsuitable, stop the release; do not retune on this test set. Further development needs a new independent holdout for an unbiased final claim.
- [ ] Keep report/artifact backups; do not publish local absolute paths or raw datasets in the UI.

### Stage 1 acceptance

- [ ] Freeze record and final report are complete and mutually consistent, or release is explicitly blocked with a reason.
- [ ] Website configuration will use exported policy rather than the current default threshold `0.6`.
- [ ] The final report is labeled honestly, without claiming medical reliability, complete local species coverage, or guaranteed non-venomous identification.

## Stage 2 — Production security review and remediation

### Outcome and boundaries

A tested security baseline for authentication, authorization, uploads, privacy, and runtime configuration. Testing is restricted to owned local/staging systems using test accounts and bounded inputs. No destructive load tests, real-user data exposure, or unauthorized external scanning.

Perform a baseline review before stages 3–6, then repeat the relevant checks against the final integrated application. Production infrastructure changes require separate approval.

### 2A. Identity and database foundation

- [ ] Inventory active endpoints, credential types, public/private data, database connections, and model-loading boundaries.
- [ ] Consolidate duplicate SQLAlchemy declarations into the active shared extension/model set. Update all imports atomically and test auth/OAuth on an existing database copy.
- [ ] Keep singular `user.id` authoritative. Do not merge or drop legacy `users`, `cards`, or `snakes` records without an explicit migration mapping and approval.
- [ ] Introduce a versioned migration mechanism for new tables/columns/indexes, enforcing foreign keys on the actual ORM connections. Test upgrade and repeat application.
- [ ] Normalize emails consistently across create/login/reset; audit existing collisions before imposing constraints. Do not silently merge identities.
- [ ] Validate request object types and allowed fields before use; malformed JSON/list/scalar inputs must not cause an unhandled exception. Bound email, username, password, and request sizes.

### 2B. Revocable user sessions: concrete target design

Replace ordinary custom signed bearer credentials with opaque server-side sessions while retaining the frontend memory-only bearer approach. This avoids a simultaneous cross-origin cookie migration and gives password reset reliable revocation.

Proposed `user_sessions` table:

| Column | Rule |
| --- | --- |
| `id` | Internal primary key |
| `user_id` | Required foreign key to singular `user.id`, indexed |
| `token_hash` | Unique SHA-256 digest of a random token, never raw token |
| `created_at`, `expires_at` | UTC timestamps |
| `absolute_expires_at` | Original session-family deadline, not extended by refresh |
| `revoked_at` | Nullable UTC timestamp |

- [ ] Generate at least 32 random bytes for each session token. Set a one-hour active lifetime and a seven-day absolute session-family maximum as initial product defaults; use one configuration source and matching response expiry values.
- [ ] Store only digests; validate membership in this table, expiry, revocation, and current user existence on every private request.
- [ ] If retaining `/refresh`, atomically rotate/revoke the old session, preserve the original absolute deadline, and issue no session from an expired/revoked credential. An expired session requires login, not silent resurrection.
- [ ] Local login/register and completed Google OAuth issue the same ordinary session type. A normal token can never authorize admin APIs.
- [ ] `/logout` revokes the current ordinary session; password reset revokes all ordinary sessions and any admin sessions for that user.
- [ ] Remove fallback signing-key behavior and the old token parsing path once all issuers/consumers have migrated. Existing sessions intentionally become invalid; communicate the sign-in requirement rather than accepting two token systems indefinitely.
- [ ] Keep the admin plan's separately scoped 30-minute admin sessions, checking active admin membership per request. Avoid duplicating credential passwords.
- [ ] Ensure login/password-reset races cannot mint a session from a password verified before a concurrent reset: use a credential-version check or transaction-safe recheck at issuance. Refresh and reset must likewise serialize/recheck session validity.
- [ ] Keep tokens out of persistent frontend storage, URLs, error logs, analytics, and browser-readable config. Clear/cancel private Query data on logout and ignore late responses from obsolete sessions.
- [ ] Update existing frontend/backend auth tests and mocks together. Reload intentionally signs out until a separately designed secure persistent session is requested.

### 2C. OAuth and password security

- [ ] Remove the unsupported `/link` route if no legitimate consumer exists. If linking is required later, use reauthenticated current identity plus a new provider-verified, browser-bound OAuth transaction; a caller-supplied identity/token string is not proof.
- [ ] Preserve PKCE, exact redirect URI, state/browser-verifier binding, short transaction TTL, atomic single-use consumption, verified Google email, and no automatic same-email linking.
- [ ] Audit alternate provider/GET callback paths; expose only flows that have equivalent protections and tests. Do not assume dormant GitHub code is production-ready.
- [ ] Validate every exposed PKCE helper against S256 test vectors; a random value is not a verifier-derived challenge. Audit helper use before replacing/removing it.
- [ ] Require a configured secret in all environments that issue security credentials; no built-in fallback key.
- [ ] Continue approved password hashing, allow password-manager paste, never log passwords, and apply consistent policy at register/reset/admin provisioning. Initial bound: 10–128 Unicode code points; never truncate silently or normalize passwords.
- [ ] Use generic invalid-login/reset responses and comparable credential-check work to reduce account enumeration. No permanent account lockout that an attacker can trigger merely by knowing an email.

### 2D. Rate limits, upload/resource limits, and authorization

- [ ] Rate-limit local/admin login, OAuth initiation/callback, reset requests/confirmation, inference, and admin uploads. Cover account and client-address dimensions where applicable.
- [ ] Initial reviewable limits: login 5 failed attempts per account/15 minutes and 30 attempts per IP/15 minutes; reset requests 3 per address/hour and 20 per IP/hour; prediction 10 requests per IP/minute; admin uploads 20 per admin/hour. Validate usability and capacity in staging; these are starting limits, not a security guarantee.
- [ ] Choose multi-worker-consistent limiter storage supported by the actual host. A per-process dictionary is not a production limiter. Define and test behavior if the limiter store fails; never silently disable limits.
- [ ] Bound limiter-key/cardinality storage and expire entries; avoid retaining raw account addresses unnecessarily. Trust forwarded IP headers only from explicitly configured trusted proxies.
- [ ] Enforce upload bytes, decoded pixels, allowed formats, bounded concurrency, and processing deadlines as specified in each feature. Return controlled `413`, `415`, `429`, and `503` errors.
- [ ] Test a route/role matrix: guest, ordinary local user, OAuth user, active admin, disabled admin, expired/revoked token. All admin mutations require backend authorization.
- [ ] Private history queries include the current user filter in SQL, not a later UI check. Return indistinguishable `404` for missing or another user's object.
- [ ] No endpoint may accept filesystem/model paths, arbitrary remote image fetch targets, SQL fragments, or unvalidated object fields.

### 2E. Browser, dependencies, and operational controls

- [ ] Keep explicit CORS origins. Bearer-only private endpoints require an Authorization header; no implicit cookie fallback. A future cookie migration must add appropriate SameSite/CSRF protections and recheck cross-origin behavior.
- [ ] Enforce HTTPS in production; do not run the Flask development server as the public server. Enable HSTS only after correct HTTPS/domain setup.
- [ ] Establish a restrictive Content Security Policy tested against actual assets, API origin, image previews, and OAuth redirects; include framing protection, `nosniff`, and a restrictive referrer policy. Test policy in staging before enforcement.
- [ ] Render card/history/translation text as escaped text, not injected HTML. Validate outbound attribution links and forbid executable URL schemes.
- [ ] Audit pinned runtime and frontend dependencies, unused packages, lockfile reproducibility, and licenses. Resolve declared-vs-imported dependencies without bypassing security checks.
- [ ] Scan project/tracked files for accidental secrets without printing secret values; rotate any exposed credential through an approved process.
- [ ] Redact request bodies, tokens, OAuth codes, password-reset fragments, private history, and uploaded metadata from logs/error monitoring. Apply access control and a bounded log-retention policy.
- [ ] Verify backup confidentiality and restoration for the database/media; verify secret rotation and session invalidation procedures on staging accounts.
- [ ] Verify storage durability, worker count, TensorFlow memory/cold start, HTTP timeouts, and outbound-mail support on the intended backend host. Do not claim free-tier compatibility until measured.
- [ ] Record findings with severity, file/endpoint, safe reproduction, remediation, test evidence, and residual risk. No unresolved critical/high findings before public release; lower-severity exceptions need an explicit owner and rationale.

### Stage 2 tests and gate

- [ ] Logout, rotation, expiry, all-session reset revocation, admin deactivation, and cross-scope token rejection are tested server-side.
- [ ] OAuth replay/state mismatch, malformed input, same-email collision, and abandoned callback tests pass.
- [ ] Ownership, XSS text rendering, multipart limits, storage-path controls, generic errors, and rate-limit tests pass on bounded fixtures.
- [ ] Clean-install test environment reproduces imports, backend tests/lint, frontend tests/build, and real browser login flows.
- [ ] Security findings are resolved or formally accepted; future features are not marked reviewed before they exist.

## Stage 3 — Password reset

### Outcome and prerequisites

A local email/password user can request a short-lived reset email, choose a new password, and sign in again. Requires Stage 2 revocable sessions, consistent identity models, and a working approved mail transport. Google-only accounts continue using Google; reset must not silently convert them into local accounts.

Admin memberships use the same local credential. Resetting that credential revokes both user and admin sessions, but never grants/reactivates membership. The user must sign in separately at `/admin/login` afterward.

### 3A. Data and APIs

Proposed `password_reset_tokens`:

| Column | Rule |
| --- | --- |
| `id`, `user_id` | Primary key and required singular-user foreign key |
| `token_hash` | Unique SHA-256 digest of at least 32 random bytes |
| `created_at`, `expires_at` | UTC timestamps, 15-minute validity |
| `used_at`, `invalidated_at` | Nullable timestamps |

| Endpoint | Input | Result |
| --- | --- | --- |
| `POST /password-reset/request` | `{ email, locale? }` | Generic `202` message for eligible, absent, or OAuth-only accounts |
| `POST /password-reset/confirm` | `{ token, password }` | `200` generic completion; no new session token |

- [ ] Validate and normalize email as for login; allow only `en`/`my` locale when localization is enabled. Keep response shape and status independent of account existence.
- [ ] Apply request/confirmation limits without disclosing per-account status; malformed request syntax may return `400` uniformly.
- [ ] Generate a token only for eligible local accounts. Store its digest, never its raw value. A new accepted request invalidates prior reset tokens transactionally.
- [ ] Confirmation atomically claims an unexpired/unused token, changes the password hash, invalidates all reset tokens for the user, and revokes all ordinary/admin sessions in one transaction.
- [ ] Handle concurrent requests/confirmations: exactly one redemption succeeds, and no pre-reset credential can issue a usable post-reset session.
- [ ] Use the same password policy as registration. Never reset a Google-only identity or update email/provider/admin membership from the payload.
- [ ] Do not consume a token on page view or GET: mail-security scanners must not trigger password changes. Missing/expired/used tokens get a generic invalid-link message and a request-new-link action.
- [ ] Add indexed cleanup of expired/used reset rows with bounded retention; raw links are never retained in audit logs.

### 3B. Email transport and link privacy

- [ ] Choose one approved SMTP or transactional-email provider before production implementation. Configure credentials only server-side and verify sender/domain ownership and delivery limits.
- [ ] Use an allowlisted configured frontend origin, never the request Host header, to construct reset links. Proposed frontend location: `/reset-password#token=<opaque-token>`; fragments avoid sending the token in the initial HTTP request.
- [ ] On the reset page, read the fragment into component memory and immediately remove it from the address bar. Never persist it in localStorage/sessionStorage or send it to analytics. Refresh after scrubbing may require reopening the email link; explain that state.
- [ ] Mark reset pages/responses no-store and no-referrer, and avoid third-party assets/scripts on the reset page that could read the fragment.
- [ ] Send plain-text plus escaped HTML mail with expiry and an ignore-if-unrequested notice. Do not put passwords, account roles, or unnecessary profile details in mail.
- [ ] Use a local/test mail sink and designated test inbox first; do not print raw reset tokens into shared logs.
- [ ] Choose a delivery mechanism that does not expose account existence through synchronous eligible-account-only SMTP latency. For queued delivery, protect the short-lived raw token in restricted/encrypted job storage, delete it after send/expiry, and prevent duplicate sends. Do not claim the token exists only hashed if it is also in an unprotected queue.
- [ ] Handle provider failure with safe generic responses, operational alerts without tokens, bounded retry, and no reuse of superseded links. Keep reset unavailable for all users with a generic service error if the transport is globally unconfigured.
- [ ] Send a separate password-changed notification after commit, without a reset token or password.

### 3C. Frontend

Targets: existing `features/auth` API/types/components/pages and `app/router.tsx`.

- [ ] Add `/forgot-password` with email, pending state, generic confirmation, and back-to-login link.
- [ ] Add `/reset-password` with new password, confirmation, visibility toggles, invalid-link and success states. Allow use even if an ordinary user is currently signed in.
- [ ] Add “Forgot password?” to local and admin login. This is credential recovery, not an admin signup route.
- [ ] Do not show whether the email belongs to Google or a local identity. A general “If you use Google, sign in with Google” note is safe for all users.
- [ ] After success clear relevant local auth/private caches and direct to login; do not automatically log in. Never allow arbitrary return URLs from the reset link.
- [ ] Use accessible labels, password-manager autocomplete, keyboard navigation, live error messages, and responsive forms.

### Stage 3 acceptance tests

- [ ] Existing/absent/OAuth-only accounts have generic equivalent request behavior; mail only goes to eligible controlled accounts.
- [ ] Expired, forged, duplicate, previously used, and superseded tokens cannot reset a password.
- [ ] Concurrent redemption, mail retry, reset-vs-login, reset-vs-refresh, and database rollback cases preserve the security invariants.
- [ ] Old password and all prior ordinary/admin tokens fail after success; new password works; membership is unchanged.
- [ ] Real mail delivery to a designated test inbox and the full browser flow are verified without exposing links in reports.

## Stage 4 — Private prediction history

### Outcome and privacy decision

Signed-in users may explicitly choose to save prediction results to their own history. Guests still use prediction without storage. The initial history stores result metadata only: no image, thumbnail, filename, EXIF, coordinates, or original file hash.

This deliberately preserves the base prediction plan's no-image-retention behavior. A future thumbnail feature would need a separate consent/storage/deletion design.

Prerequisites: basic prediction works, Stage 2 user sessions/ownership checks are implemented, and migration/retention support exists. Admin membership gives no right to read another user's history.

### 4A. Data model

Proposed `prediction_history`:

| Column | Rule |
| --- | --- |
| `id` | Random UUID primary key; unpredictability does not replace ownership checks |
| `user_id` | Required singular-user foreign key |
| `request_id` | User-scoped idempotency key, unique with `user_id` |
| `model_id`, `model_sha256` | Exact artifact identity at prediction time |
| `status`, `predicted_class` | Accepted label including unknown, or rejected with null label |
| `confidence`, `threshold` | Original finite full-precision scores and frozen threshold |
| `created_at`, `expires_at` | UTC timestamps; initial retention 90 days |

Index `(user_id, created_at, id)` for stable pagination and `expires_at` for cleanup. Enforce status/label/range constraints. Do not store translated names or current card descriptions as authoritative prediction data; model labels remain immutable.

### 4B. Extend inference without trusting browser results

- [ ] Extend `POST /predict` to permit one new multipart field `save_history=true|false` and a bounded UUID `Idempotency-Key` header for opted-in authenticated requests. This is an explicit extension of the base plan's strict field allowlist.
- [ ] Default saving to false. Send an ordinary bearer token only when saving is requested. If saving is requested without valid auth, return `401` before inference; never silently save anonymously or downgrade to unsaved success.
- [ ] Derive owner from the validated server session, never `user_id` input. Only the server's actual inference result may create a record; do not accept a POST of browser-supplied scores/classes to create history.
- [ ] Store successful inference outcomes, including accepted unknown and low-confidence rejection, but not network/validation/model failures.
- [ ] Recheck session validity before committing history, so a logout/reset during a long prediction does not authorize a late write. If auth expires after inference, return the result as unsaved with explicit auth-required save status, rather than writing privately without authorization.
- [ ] Add `history: null` for ordinary requests and a save outcome object for opted-in requests, such as `{ status: "saved", id }` or `{ status: "not_saved", reason: "storage_unavailable" }`. Inference success can survive a history-storage failure, but the UI must not claim it was saved.
- [ ] Enforce uniqueness of the user/request ID to prevent duplicate records after a response loss. An idempotent retry returns the original record/result, not a newly computed result under the same request identity. Require a new key for a changed image; do not persist original image bytes to implement retries.
- [ ] Prevent concurrent duplicate requests from producing duplicate rows; avoid automatic mutation retries. If the first computation failed before saving, an explicit retry can run again because no completed result exists.

### 4C. History APIs and frontend

| Endpoint | Access | Behavior |
| --- | --- | --- |
| `GET /me/predictions?cursor=…&limit=20` | Ordinary user bearer | Own unexpired records only; bounded page size, stable newest-first order |
| `GET /me/predictions/<id>` | Same | Own result details or uniform `404` |
| `DELETE /me/predictions/<id>` | Same | Delete own record; `204`, or uniform `404` |
| `DELETE /me/predictions` | Same | Explicit clear-all operation for current user only |

- [ ] Validate cursor/limit, cap page size at 50, and keep all query filters owner-scoped. No arbitrary sort/SQL fields.
- [ ] Add `/history` and `/history/$id`, protected by verified ordinary authentication with a safe internal login return destination.
- [ ] Add a default-off “Save this result to my history” checkbox before inference, explaining metadata-only storage and 90-day retention. Guests see sign-in guidance; changing pages for login does not upload or persist their selected image.
- [ ] Show timestamp, possible category or rejection/unknown state, model score, model ID, and delete control. Do not imply a historical result was re-evaluated by a newer model.
- [ ] Show a distinct “Prediction complete, history not saved” state on storage/auth failure. Do not offer a fake save retry that simply submits browser-held scores.
- [ ] Include empty, loading, pagination, expired-session, network-error, delete-confirmation, and clear-all-confirmation states.
- [ ] Scope Query keys by user identity, clear private data on logout/account switch, and cancel/ignore obsolete fetches. Never persist private history into a shared browser cache.
- [ ] Keep safety warnings visible on detail pages and educational links label-based. If a card changes, identify linked text as current educational content, not a historical prediction revision.

### 4D. Retention and acceptance

- [ ] Provide an operator-run cleanup command for expired records; schedule it only with deployment approval. Queries exclude expired rows even if cleanup is delayed.
- [ ] Explain 90-day retention and user deletion in the UI/privacy copy. Database backups may retain deleted rows until backup expiry; establish a maximum backup lifetime before public release and do not promise instant erasure from all backups.
- [ ] Account deletion, if later implemented, must remove dependent history. Do not add an incomplete account-deletion feature merely for this stage.
- [ ] Test two distinct users, guests, admins, invalid tokens, object-ID probing, pagination isolation, concurrent save retries, expiry, delete/clear ownership, and safe restoration behavior.
- [ ] Verify opt-out makes no history record; no original image/metadata is retained; an API caller cannot forge a saved model result.

## Stage 5 — Administrator image uploads for cards

### Outcome and prerequisites

An active administrator can replace a card's illustration with an approved licensed/owned image; public visitors see an optimized sanitized derivative. The six labels and classification behavior do not change.

Requires the basic admin-card plan, Stage 2 authorization/limits, and durable storage. Do not write uploaded files into frontend `public/`, Vercel build output, the model directory, or the dataset.

### 5A. Storage and schema

Initial local implementation: configured backend media directory outside the code/static tree, serving only sanitized published files through a controlled route. Before production, confirm durable filesystem/quota/backup support or select one private object-storage backend. Do not implement several storage adapters speculatively.

Proposed `card_media`:

| Column | Rule |
| --- | --- |
| `id` | Random UUID |
| `storage_key` | Server-generated derivative key, never a client path |
| `uploaded_by_admin_id` | Required admin membership foreign key |
| `status` | `pending`, `published`, or `retired` |
| `mime_type`, `byte_size`, `width`, `height` | Facts about sanitized derivative |
| `sha256` | Digest of derivative bytes |
| `alt_text_en` | Required plain text; Burmese text added in Stage 6 |
| `credit`, `license`, `source_url` | Rights/provenance fields; source URL optional, never fetched automatically |
| `created_at`, `published_at` | UTC timestamps |

Add nullable `image_media_id` to the planned `snake_cards` table, referencing `card_media.id`. Null continues to use the existing category illustration. Preserve previous content and image references during migration.

### 5B. Processing and validation

- [ ] Accept only JPEG/PNG inputs; maximum file 5 MiB, request within 8 MiB, and decoded pixels at most 20 million. Validate content/dimensions, not only filename/MIME.
- [ ] Reject corrupt/truncated files, SVG/HTML, unsupported formats, and animated uploads. Do not expose original upload bytes even temporarily through a public route.
- [ ] Apply EXIF orientation, convert color consistently, resize within 1600×1600 preserving aspect ratio, and re-encode a new JPEG derivative with an explicit neutral background for transparency. Strip EXIF/GPS/comments and unneeded metadata.
- [ ] Bound processing concurrency, memory, output size, and request time. Limits should be independent of model inference resources where practical.
- [ ] Generate storage names with UUIDs and a fixed server-controlled extension. Ensure resolved paths stay under the configured media directory; never use supplied filenames or source URLs as filesystem targets.
- [ ] Require English alt text and rights confirmation; collect credit/license information. Do not assume any image found online is reusable.
- [ ] Do not upload images to a third-party AI/scanning service without approval. If later required, document privacy, cost, and storage implications first.

### 5C. Two-step upload and publication

| Endpoint | Access | Behavior |
| --- | --- | --- |
| `POST /admin/card-media` | Active admin bearer | Multipart image plus allowed metadata; create pending sanitized derivative, return opaque media ID |
| `GET /admin/card-media/<id>/preview` | Active admin bearer | Authorized pending preview; never token in URL |
| `PATCH /admin/species-cards/<label>/image` | Active admin bearer | Attach validated media ID or null, using expected current version |
| `GET /media/card-images/<id>` | Public | Serve only currently published sanitized derivative, with fixed MIME and nosniff |
| `DELETE /admin/card-media/<id>` | Active admin bearer | Remove unreferenced pending media; reject deleting an attached image |

- [ ] Keep the existing five-field text `PUT` contract separate from image attachment so text saves cannot accidentally erase an image reference.
- [ ] Include a numeric card version and compare-and-swap update for image attachment; return `409` for stale edits. Ensure every card mutation increments it so separate editors cannot silently overwrite each other's work.
- [ ] Only allow the uploading admin to use/delete their pending media, unless an explicit shared-review workflow is later added. Administrators may edit the public card only through the authorized attachment endpoint.
- [ ] Revalidate admin session/membership immediately before mutation, including after image processing.
- [ ] Write derivative bytes to a temporary server-generated file, atomically finalize it, then create the database media record. On failure clean session-created files; a reconciliation job handles crash-created orphans.
- [ ] Attach new media and retire the old reference transactionally. Do not delete the previous file before the new reference commits. Pending/retired objects are not publicly served.
- [ ] Clean unreferenced pending files after 24 hours and retired files after a 7-day recovery window, using an explicit operator-run cleanup command. Document backup/cache retention separately.
- [ ] Public responses contain only published media URL, dimensions, alt text, and public credit, not storage keys/admin identity. Use relative or configured trusted media URLs; do not accept arbitrary URLs in card write payloads.
- [ ] Public media cache policy must support the promised removal behavior. Start with revalidation rather than long-lived immutable caching; add purge/version rules before introducing a CDN.

### 5D. Frontend and verification

- [ ] Extend the existing admin editor with choose image, local preview, alt text, rights fields, upload progress/pending state, cancel, and explicit “Use this image” confirmation.
- [ ] Use authenticated fetch-to-blob for pending previews and revoke object URLs. Never put an admin bearer in an image URL.
- [ ] Preserve current published image on validation/upload/attach failure. Show stale-edit conflict clearly rather than overwriting.
- [ ] “Restore illustration” sets the reference to null after confirmation; it does not erase category content or delete model labels.
- [ ] Public cards maintain aspect ratio, responsive sizing, alt text, lazy loading, credit, and image-load fallback to the known local illustration.
- [ ] Update generated-illustration wording appropriately for uploaded photos without claiming the photo proves identity. Keep the general not-for-identification warning for every card.
- [ ] Test active/disabled admins, ordinary-user denial, forged paths, unsupported types, decompression limits, EXIF stripping, orphan cleanup, concurrent replacement, referenced deletion, and missing storage.
- [ ] Verify publication/cache behavior in a browser and backup/restore on a local database/media copy. Stopping after a successful upload without testing attachment is insufficient.

## Stage 6 — Burmese localization

### Outcome and scope

Visitors can switch between English and Burmese for navigation, auth/reset, prediction/results/history, educational content, first aid, and admin screens. Burmese translations must preserve medical and classification uncertainty.

Use ISO language code `my` for Burmese and `en` for English. Existing legacy columns ending `_mm` are historical database names, not the new locale code. Both languages are left-to-right.

### 6A. Frontend localization foundation

- [ ] Add one typed message-catalog approach, preferably `i18next` plus `react-i18next`, after checking existing packages. The user installs dependencies and synchronizes the lockfile.
- [ ] Create `src/shared/i18n/` with initialization, typed English source keys, Burmese messages, locale validation, and formatting helpers; do not scatter translation conditionals through components.
- [ ] Cover all visible strings: buttons, headings, validation, placeholders, aria labels, loading/errors, unknown/rejected semantics, empty states, confirmations, safety notices, and email/reset guidance.
- [ ] Use named interpolation/plural support, not concatenated sentence fragments. Never render translation strings as untrusted HTML.
- [ ] Add a labeled English/Burmese switch accessible by keyboard on public/auth/admin layouts. Persist only the non-sensitive locale preference, with storage-unavailable handling.
- [ ] Choose explicit saved preference first, then a supported browser locale, then English. Update document `lang`, document title, and accessible labels when language changes.
- [ ] Keep route paths and canonical model/API labels unchanged; do not translate `/identify`, snake label keys, scientific Latin names, or security token values.
- [ ] Use `Intl.DateTimeFormat`/`NumberFormat` with supported locale fallbacks for timestamps/scores. Never localize machine API numeric values into strings.
- [ ] Map stable backend error codes to catalog keys. Unknown server errors use a translated generic message rather than displaying an untranslated traceback.
- [ ] Switching language must not discard form fields, selected images, active result, or history position. Include locale in server-content query keys to prevent cross-language cache mistakes.
- [ ] Load a licensed Unicode Myanmar-capable font, preferably self-hosted, and verify shaping on real browsers/devices. Use sufficient line height, flexible card height, wrapping, and touch targets; do not rely on English text width.
- [ ] Require Unicode Burmese, not Zawgyi. Do not silently auto-convert text with heuristic transformations; explain supported input where needed. Never normalize passwords/tokens as part of localization.

### 6B. Translated card content

Keep existing English card fields as the authoritative source in this stage. Add a dedicated translation table rather than reusing the unrelated legacy `snakes` table.

Proposed `snake_card_translations`:

| Column | Rule |
| --- | --- |
| `label`, `locale` | Composite unique key; FK to planned snake card, locale `my` initially |
| `common_name`, `description`, `habitat`, `coexistence` | Reviewed plain text |
| `source_version` | English card version translated from |
| `review_status` | `draft`, `approved`, or `needs_review` |
| `reviewed_by_admin_id`, `reviewed_at`, `updated_at` | Review accountability |

- [ ] Add `GET /species-cards?locale=en|my`, preserving the existing English default. Reject unsupported locales or normalize only documented aliases; never map arbitrary input to file paths.
- [ ] For each card, use the complete approved Burmese translation only when it matches the current source version. Otherwise return English with explicit `content_locale: "en"` and a visible “Burmese translation pending” notice.
- [ ] Do not silently mix translated common name with unreviewed safety instructions. Mark fallback sections with `lang="en"` for assistive technology.
- [ ] Keep scientific name, canonical label, venom mapping, classifier order, and confidence policy unchanged. Burmese common names need knowledgeable review; do not invent a one-to-one name where regional names are ambiguous.
- [ ] Add backend-authorized admin translation endpoints for saving a draft and explicitly approving it. Require all translated fields, the expected source version, and a review confirmation. Concurrent English updates must prevent approving an obsolete draft.
- [ ] English safety/content changes mark affected translations `needs_review`. Translations remain editable without changing the model or English original.
- [ ] Add Burmese image alt text to Stage 5 media metadata, with reviewed English fallback. Credit/license identity and source links remain accurate, not machine-translated into different ownership claims.
- [ ] Use Unicode-aware text bounds generous enough for Burmese combining characters; count consistently on frontend/backend. Do not cut text mid-grapheme or force English-length limits without review.

### 6C. Safety-critical language review

- [ ] Have a fluent Burmese reviewer approve UI/auth/reset text and a qualified medical/wildlife reviewer check first aid, coexistence, venom language, and category ambiguity before public release.
- [ ] Preserve the distinctions between “possible match,” accepted unknown, and insufficient confidence. Never translate any into “safe snake” or “definitely not a snake.”
- [ ] Preserve urgent-care instructions and prohibitions against cutting, suction, tight tourniquets, and delaying care for identification. Do not introduce local emergency numbers without verified location-specific sources.
- [ ] Recheck the medical source already used by the site at implementation time: https://www.who.int/teams/control-of-neglected-tropical-diseases/snakebite-envenoming/treatment . Translation should reflect current reviewed guidance, not expand it with unsupported remedies.
- [ ] Machine translations may be drafts only. Do not send private user data or unpublished sensitive content to an external translation service without approval.
- [ ] Reset email locale is only a presentation choice: `my`/`en` templates have identical security behavior, expiry, and links. If Burmese mail is not reviewed yet, use the reviewed English template with a clear fallback.
- [ ] Keep translation review status and source revision for safety text. Do not mark the whole site bilingual while core safety/error strings still silently fall back.

### Stage 6 acceptance tests

- [ ] Message-key completeness, interpolation, locale fallback, invalid locales, storage denied, and locale-aware query cache tests pass.
- [ ] Public/auth/admin/reset/prediction/history flows work in both languages without changing API labels or results.
- [ ] Draft/stale translations never appear as approved public Burmese content; source-version conflicts and reviewer authorization are tested.
- [ ] Keyboard navigation, screen-reader labels, Myanmar shaping, line breaking, 320px layout, zoom, and English scientific names are checked in actual browsers.
- [ ] Fluent and safety-domain reviewer approvals are recorded. Missing approval blocks publication of the affected Burmese content, not hidden under a checked implementation box.

## 3. Verification and user-run commands

### Commands already available

Run from `serpant-be/`, after reviewing dependencies and migrations for the active stage:

```bash
make test
make lint
make run
```

Run from `serpant-fe/`, in a separate terminal:

```bash
npm test
npm run build
npm run dev
```

These commands are verification/development, not deployment. The model final-test command appears only in Stage 1 with explicit once-only gates.

### Commands that must be implemented before use

Do not paste imagined migration/cleanup commands into a terminal. Each implementation stage must supply actual commands and tested semantics for:

- Database backup and versioned migrations; commands must use the configured database location, not an assumed filename.
- Session/reset-token expiry cleanup.
- Mail test delivery to a designated inbox/local sink.
- Prediction-history retention cleanup.
- Pending/retired card-media cleanup and orphan reconciliation.

Names and scheduling are not claimed to exist today. Production schedulers, email-provider setup, storage permissions, and hosting changes require approval when the stage reaches that point.

### Evidence to capture per stage

Record implementation files, migrations applied, tests and exact outcomes, browser flow/viewport results, reviewer approvals, unresolved limitations, and rollback instructions. Redact credentials and personal data. “Code written,” “unit tests passed,” and “real feature verified” are distinct statuses.

## 4. Completion and public-release gate

| Stage | Implementation complete | User-run checks reviewed | Browser/domain review complete |
| --- | --- | --- | --- |
| Model finalization | [ ] | [ ] | [ ] Model policy/metrics reviewed |
| Security baseline and final recheck | [ ] | [ ] | [ ] Findings resolved/accepted |
| Password reset | [ ] | [ ] | [ ] Controlled real mail flow |
| Private prediction history | [ ] | [ ] | [ ] Ownership/retention UX |
| Admin image uploads | [ ] | [ ] | [ ] Publish/replace/restore flow |
| Burmese localization | [ ] | [ ] | [ ] Fluent + safety review |

- [ ] Both base feature plans are implemented and verified, not only these extensions.
- [ ] Full regression/security review is repeated after all enabled extensions.
- [ ] Hosting feasibility, HTTPS, email delivery, durable storage, backup/restore, rate limiting, and resource capacity are confirmed for the selected deployment environment.
- [ ] Privacy and retention wording match actual behavior; user images are not collected for training; private history is not exposed to admins by default.
- [ ] No unresolved critical/high security issue or unsupported medical claim remains.
- [ ] The project owner explicitly approves a separate deployment stage. This document alone never authorizes going live.
