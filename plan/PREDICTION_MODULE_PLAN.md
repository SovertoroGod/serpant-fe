# Stage: Frontend and backend prediction module

## Status, goal, and boundaries

Planning only. This document does not implement inference, run commands, evaluate a model, or approve deployment.

Deliver one local end-to-end feature: select a snake photograph in React, send it to Flask, run the existing MobileNetV2 artifact, and show an understandable result with educational context and persistent safety guidance.

This is the detailed implementation checklist for Stage C of `../../plan/MOBILENETV2_WEBSITE_READINESS_PLAN.md`. That document remains authoritative for model selection, policy freeze, and the once-only held-out evaluation. Do not repeat training or final evaluation as part of routine integration testing. The API error format and frontend file targets below refine the older integration outline to match the current application.

The user runs commands, installs, tests, builds, and servers. Implementation needs a separate request. No application code, secrets, datasets, model artifacts, hosting settings, or existing plans are changed by creating this file.

Out of scope: MobileNetV3/custom-CNN training, model tuning, batch predictions, image URL fetching, live camera capture, prediction history/database tables, automatic upload collection, Grad-CAM, report dashboards, admin model uploads, and deployment.

## Current evidence

- `serpant-be/app/routes/predict.py` declares a blueprint but no prediction endpoint.
- `serpant-be/models/mobilenetv2-clean/` contains `model.keras`, `metadata.json`, `class_names.json`, `preprocessing.json`, `config.yaml`, and `reload_parity.json`.
- Export metadata identifies MobileNetV2 and the validation-selected threshold `0.4586234390735627`. Its seven outputs are the six named snake categories plus `unknown`.
- Export metadata records reload parity on two synthetic inputs. The model file was located during planning; its checksum and runtime compatibility were not independently verified here.
- `serpant-be/results/mobilenetv2-clean/` contains validation and threshold reports. No final-test report was found in the inspected results directory. This is not proof that no evaluation occurred elsewhere; confirm execution history and the freeze record before release.
- `app/config.py` currently defaults to `models/snake_classifier.keras` and threshold `0.6`, neither of which should silently substitute for this bundle's location/policy.
- `ml/pipeline.py:77` defines the evaluation image decoder. Exported rescaling is already inside the model.
- The frontend now has home, local/Google authentication, account, and health routes. Older architecture descriptions calling it only a health scaffold are historical.
- Homepage educational content is currently static. Admin-managed card content has a separate plan; prediction must not depend on that feature already being implemented.

## 1. Preconditions and model integrity

- [ ] Confirm the selected artifact and policy against the freeze checklist in the website-readiness plan. If freeze/final-test evidence is absent, keep the feature explicitly an unvalidated local prototype, not a release-ready identifier.
- [ ] Complete the existing model/policy freeze and final evaluation gates before claiming website model readiness. Do not tune using test data or change output paths to bypass a prior final report.
- [ ] Use approved non-test or synthetic fixtures for software tests, UI development, and inference debugging. Do not use held-out examples as an interactive tuning set.
- [ ] Validate the model checksum against metadata, exact ordered labels, class-to-index map, input/output shapes, schema version, and preprocessing agreement.
- [ ] Require the exact class order from the export, never alphabetical sorting or runtime dataset scanning:

```text
banded_krait
burmese_python
cobra
oriental_rat_snake
reticulated_python
russell_viper
unknown
```

- [ ] Preserve residual dataset/leakage uncertainty and label limitations from the readiness plan. Confidence is not a calibrated probability of correct identification.

## 2. Backend configuration and classifier service

Primary targets:

- `serpant-be/app/config.py`: one trusted artifact directory and upload limits.
- `serpant-be/app/services/classifier.py`: new focused bundle-loading/inference service, if no implementation exists when work begins.
- `serpant-be/app/services/images.py`: bounded decoding/preprocessing, sharing the evaluation decoder where appropriate.
- `serpant-be/app/routes/predict.py`: request validation and response construction.
- `serpant-be/app/__init__.py`: register the per-application service without breaking health/auth startup.
- `serpant-be/app/utils/errors.py`: preserve consistent JSON errors, including framework-generated upload errors.

- [ ] Introduce a single backend-relative `MODEL_DIR`, initially `models/mobilenetv2-clean`, resolved through the existing configuration pattern. Read model, labels, preprocessing, and policy from the same directory.
- [ ] Audit consumers of `MODEL_PATH`, `CLASS_NAMES_PATH`, and `CONFIDENCE_THRESHOLD`. Remove unused overlapping settings when safe; serving must not silently override exported threshold with `0.6` or another environment value.
- [ ] Document only non-secret configuration in the existing environment template during implementation; do not print or edit actual secrets.
- [ ] Load the trusted local `.keras` file with `compile=False` and safe deserialization. No user-selected paths, uploaded models, remote downloads, or fresh ImageNet construction.
- [ ] Lazy-load once per application worker with synchronized initialization. Cache validated artifacts, not upload results; protect against repeated expensive load attempts after a failure. A configured artifact replacement requires restart.
- [ ] Keep unrelated Flask routes functional when ML dependencies or the bundle are unavailable; return controlled prediction `503` errors and log safe diagnostics server-side.
- [ ] Inspect existing runtime/ML dependency files before choosing dependencies. Base `requirements.txt` alone does not declare TensorFlow/NumPy. Use compatible pinned inference dependencies and avoid blindly installing the entire training toolchain for serving.
- [ ] Bound per-worker inference concurrency to one active operation initially; reject excess work with `503 prediction_busy` rather than building an unbounded queue. Review actual memory/latency before increasing concurrency.
- [ ] Call the model with `training=False`; validate output shape `(1, 7)`, finite normalized scores in `[0, 1]`, and matching label count. Invalid outputs fail rather than creating a plausible result.

### Exact image preprocessing

- [ ] Inspect format and dimensions before full decode; reject zero-sized, corrupt, truncated, or over-limit images.
- [ ] Decode frame zero, apply EXIF transpose, convert to RGB, and resize to `(224, 224)` with Pillow bilinear interpolation.
- [ ] Create float32 pixels in `[0, 255]` and batch shape `(1, 224, 224, 3)`.
- [ ] Do not divide by 255 or apply MobileNet preprocessing again: `x / 127.5 - 1` is embedded in the artifact.
- [ ] Match existing alpha/grayscale conversion behavior; do not introduce cropping, letterboxing, automatic enhancement, or a different transparency background.
- [ ] Compare serving tensors and predictions with `ml.pipeline.decode_rgb` on non-test fixtures. Share a small decoder where useful without importing training/data-scanning behavior into request handling.

## 3. API contract and upload safety

### Access decision

`POST /predict` and frontend `/identify` are public in this local stage, matching the public educational homepage. No admin or ordinary user session is required; do not introduce an auth dependency solely to run inference. If a later requirement makes prediction login-only, enforce it on the backend as well as in routing. Public deployment remains a separate approval gate requiring rate/resource controls.

### Request

```text
POST /predict
Accept: application/json
Content-Type: multipart/form-data; boundary=<browser-generated>

image: exactly one JPEG or PNG file
```

No base64 JSON, remote URLs, user-provided thresholds, model names, filesystem paths, or extra form fields.

Proposed limits: file payload up to 7 MiB, total multipart request up to the existing 8 MiB (`8,388,608` bytes) limit, and decoded image up to 20 million pixels. The smaller file limit leaves room for multipart overhead. Mirror file limits in the UI but enforce all limits on the server.

- [ ] Validate the decoded format as JPEG or PNG; extension/MIME are hints, not proof. Reject other formats, including SVG, GIF, WebP, and HEIC, with an actionable message.
- [ ] Limit bytes while reading; reject empty/missing/duplicate file fields and unexpected form fields. Apply decoded-pixel and Pillow decompression-bomb safeguards before allocating large image arrays.
- [ ] Permit frame-zero processing of accepted PNG/JPEG inputs consistently with the export contract; do not decode an entire animation.
- [ ] Do not retain uploads, return their bytes, or use supplied filenames as paths. Close streams and release processing references; framework-managed temporary spooling must be request-scoped and cleaned up.
- [ ] Do not log image contents, authorization headers, image EXIF, or filenames. Return `Cache-Control: no-store` for prediction responses.
- [ ] Preserve explicit CORS origins and existing JSON error conventions. Do not enable wildcard credentialed CORS.

### Success response

```json
{
  "model_id": "mobilenetv2-clean",
  "status": "accepted",
  "predicted_class": "banded_krait",
  "confidence": 0.91,
  "threshold": 0.4586234390735627
}
```

The confidence value above is illustrative, not a measured prediction.

Rules:

- `confidence` is the maximum softmax score, evaluated at full precision.
- `confidence >= threshold`: `status = "accepted"`, with the argmax label from the ordered artifact labels. Resolve exact argmax ties consistently with NumPy's first-index behavior.
- `confidence < threshold`: `status = "rejected"`, `predicted_class = null`.
- Accepted `unknown` remains `predicted_class = "unknown"`; it is not the same as low-confidence rejection.
- `model_id` is the immutable export run ID. Reject inconsistent bundle contents instead of continuing under that ID.
- No raw top-k list, user-specific data, internal model paths, or computed “safe to handle” flag is returned.

### Error response

Use the existing application shape, not a second incompatible nested error object:

```json
{ "error": "invalid_image", "message": "Upload a readable JPEG or PNG image." }
```

| HTTP | Example stable code | Meaning |
| --- | --- | --- |
| 400 | `invalid_upload`, `invalid_image` | Missing/duplicate/empty fields, malformed image, invalid dimensions |
| 413 | `upload_too_large`, `image_too_large` | Request/file bytes or decoded-pixel limit exceeded |
| 415 | `unsupported_image_type` | Actual decoded format is not allowed |
| 503 | `model_unavailable`, `prediction_busy` | Bundle/runtime unavailable or capacity occupied |
| 500 | `prediction_failed` | Unexpected inference failure; no traceback in response |

- [ ] Ensure framework-level `413` responses also contain safe JSON and CORS headers. Frontend handling must still work if a proxy returns non-JSON errors.
- [ ] Cover every success/error branch with contract tests. Do not turn corrupt outputs or load failures into `unknown` predictions.

## 4. Frontend upload, prediction, and result flow

### Structure

```text
src/features/prediction/
  api/prediction-client.ts
  model/prediction-types.ts
  pages/identify-page.tsx
  components/image-upload.tsx
  components/prediction-result.tsx
```

Create only the files needed by the implementation; colocate tests. Reuse `src/shared/api/config.ts`, existing semantic design tokens, and shared UI primitives. Do not copy the auth JSON transport for multipart requests or introduce a second API-base convention.

- [ ] Add typed `/identify` routing and a clear “Identify a snake” homepage/navigation link without disrupting educational anchors or account routes.
- [ ] Use the existing forest/teal design system with a focused upload-and-results layout, readable mobile stacking, and a persistent safety notice. No unrelated homepage redesign or new generated imagery is required.
- [ ] Provide a labeled keyboard-accessible file picker and optional drag/drop using the same validation handler. Accept one file at a time; explain formats and size limits before upload.
- [ ] Show a local object-URL preview, filename as escaped text, replace/remove controls, and an explicit “Identify image” button. Never upload automatically after selection.
- [ ] Validate file size and supported browser-reported types for early feedback, but allow the backend to make the final content decision; do not assume an empty browser MIME type proves invalid content.
- [ ] Keep selected file/preview in component state. Use TanStack Query mutation for the server operation with automatic retries disabled. Do not store image bytes/results in persistent Zustand or browser storage.
- [ ] Send `FormData` with the field `image`; let the browser set multipart `Content-Type`. Use the existing `VITE_API_BASE_URL`, cancellation, `credentials: 'omit'`, and no-store/referrer protections.
- [ ] Validate response data at runtime: status/label/null consistency, finite scores in range, threshold relationship, and nonempty model ID. Do not trust a TypeScript cast as response validation.
- [ ] Start with a 60-second client deadline and review observed local cold/warm latency. Show an indeterminate loading state, not fake upload percentages. Explain that cancellation stops waiting and may not stop server computation.
- [ ] Abort and invalidate the current request on replace/remove/reset/unmount; use a request identity so late responses cannot replace the new selection's state.
- [ ] Disable duplicate submissions. Release obsolete preview URLs and mutation data, and permit selecting the same file again after reset.
- [ ] Show actionable messages for invalid/large files, unavailable/busy model, timeout, offline/API/CORS failure, and malformed responses. Preserve the selected image for an explicit retry; never automatically loop expensive requests.

### Result presentation

| Backend outcome | UI presentation |
| --- | --- |
| Accepted named category | “Possible match: …”, model score, model ID, and educational category link |
| Accepted `unknown` | “The model selected its unknown category”; no named snake card or no-snake guarantee |
| Rejected | “Unable to identify confidently”; no named species presented as the result |

- [ ] Label confidence as “Model score,” rounded only for display. Explain it is not a probability of correct identification; never display it as “accuracy.”
- [ ] Show “Try another photo” without encouraging anyone to approach or handle a snake to improve the image.
- [ ] Preserve cobra and Russell’s-viper category ambiguity. Do not present the output as an exact verified species or a reliable venom assessment.
- [ ] Include on upload and result states: “Informational only. Do not approach or handle a snake based on this result. If a bite is suspected, seek urgent medical care; do not wait for identification.” Link to existing first-aid content.
- [ ] Give each existing home card a stable label-based anchor if needed. Use that navigation contract to link educational information; do not import another feature's private static array into the prediction module.
- [ ] If the separately planned public card API already exists at implementation time, reuse its public content boundary. Missing/unavailable educational content must not erase a valid prediction result. Neither card edits nor display names may change model labels or confidence policy.
- [ ] Update the homepage FAQ saying prediction is unavailable only once the integration is actually functional; keep model limitations visible.

## 5. Verification checklist

### Backend and model checks

- [ ] Stubbed endpoint tests cover named acceptance, threshold equality, below-threshold rejection, accepted unknown, and deterministic tie handling.
- [ ] Artifact tests cover absent/corrupt bundle files, metadata disagreement, checksum mismatch, invalid class order/shape/policy, and missing ML runtime without breaking health/auth.
- [ ] Test single-load caching, concurrent initialization, busy responses, and cleanup after failures.
- [ ] Upload tests cover missing/duplicate fields, zero bytes, corrupt/truncated image, false MIME/extension, unsupported actual format, byte/pixel limits, grayscale, transparency, and EXIF rotation.
- [ ] Serving preprocessing matches evaluation preprocessing on independent fixtures; embedded rescaling occurs once.
- [ ] Stubbed invalid model scores (NaN, infinity, wrong shape, negative/non-normalized values) fail safely.
- [ ] User runs a real exported-model endpoint smoke test on an approved non-test image and compares its output with direct inference for the same preprocessing. Mocked success alone is insufficient.

### Frontend and browser checks

- [ ] Client tests verify multipart construction, JSON validation, non-JSON failure handling, timeout, cancellation, and absence of automatic retry.
- [ ] Component tests cover selection/removal/reselection, preview cleanup, duplicate-submit prevention, late responses, retries, and each result state.
- [ ] After the user starts both servers, test real selection → preview → request → result → educational link → reset in a browser.
- [ ] Exercise unknown/rejected/error branches using controlled test doubles where needed; clearly distinguish these from real-model evidence.
- [ ] Check mobile widths from 320px, desktop layout, keyboard-only controls, focus, announced loading/errors/results, contrast, overflow, and console/network errors.
- [ ] Verify existing home search/filters/details, first-aid links, health checks, and local/Google auth navigation have not regressed.
- [ ] Record tests/build/browser checks actually performed. Do not claim visual or end-to-end verification from source inspection alone.

## 6. User-run commands after implementation

Before running, implementation must supply the exact non-secret artifact/API configuration and any required dependency-install command based on the inspected dependency files. The proposed `MODEL_DIR` setting does not exist yet. No final-test evaluation command is included here: that belongs to the separately gated readiness plan, not integration debugging.

Backend terminal, from `serpant-be/`:

```bash
make test
make lint
make run
```

Frontend terminal, from `serpant-fe/`:

```bash
npm test
npm run build
npm run dev
```

Use backend port `5000` and frontend port `5173`. Report port conflicts rather than switching silently. Do not replace `.env` or expose secrets. Once the endpoint exists and the backend is running, a manual request from a separate terminal is:

```bash
curl --fail-with-body -X POST http://127.0.0.1:5000/predict \
  -H 'Accept: application/json' \
  -F 'image=@/absolute/path/to/approved-non-test-image.jpg'
```

Replace the image path with a deliberately selected non-test fixture. No uploaded image should be added to the training dataset automatically.

## Completion gate

- [ ] Flask serves the intended immutable artifact with verified preprocessing, class order, and exported threshold.
- [ ] React upload-to-result behavior works against the real local backend, with all failure/result states covered.
- [ ] Predictions do not require or modify the admin-card feature; educational content can evolve independently.
- [ ] Images are not intentionally retained, sensitive details are not logged, and safety/uncertainty language stays visible.
- [ ] User-run checks and actual browser evidence are reviewed; missing checks are explicitly reported.
- [ ] Model-readiness claims remain blocked until the separate freeze/final-test gates are satisfied. Local integration success does not prove clinical safety or PythonAnywhere free-tier compatibility.

A later, separately approved public-release stage must verify TensorFlow availability, worker memory/cold starts, server timeouts, upload/request limits, rate limiting, concurrency controls across workers, HTTPS/CORS, privacy/log retention, and monitoring. No deployment is authorized by this plan.
