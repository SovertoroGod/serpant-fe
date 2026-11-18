# Frontend architecture

## Scope and status

Foundation implemented; dependency installation, tests, build, and browser verification are pending and must be run by the user. This is a production-oriented structure, not a claim of production readiness. Backend code and existing auth client/context/tests are preserved. No authentication screens or prediction integration are implemented by this stage.

## Stack

- React + strict TypeScript + Vite.
- TanStack Router: typed code-based routes, nested layouts, not-found/error boundaries. No generated route files or router plugin needed.
- TanStack Query: remote/server state, cancellation, query keys, mutations and cache invalidation. Automatic mutation retries disabled.
- Tailwind CSS v4 with its Vite plugin and CSS-first semantic tokens. No Tailwind v3 config required.
- Zustand: small shared client/UI stores, selected slices only. Do not copy server responses into a competing store.
- Vitest: colocated unit tests. DOM/component and browser test tooling can be added with the auth stage.

## Current structure

```text
src/
  main.tsx                         React bootstrap
  App.tsx                          Provider/router composition
  app/
    providers.tsx                  QueryClient lifetime and application providers
    router.tsx                     Root layout, routes, error/not-found boundaries
  features/
    health/
      api/health-query.ts          Query options and keys
      pages/health-page.tsx        Working backend health-check page
  shared/
    ui/button.tsx                 Accessible shared button
    stores/ui-store.ts            Non-persistent UI state
    stores/ui-store.test.ts        Store behavior tests
  index.css                        Tailwind import and teal semantic tokens
  api.ts                           Existing API config/health transport, preserved
  api.test.ts                      Existing transport tests
  auth.ts                          Existing auth client, preserved for migration
  auth.test.ts                     Existing auth tests, preserved
  useAuth.tsx                      Existing Context implementation, not mounted
plan/
  FRONTEND_ARCHITECTURE.md
  AUTH_MODULE_PLAN.md
```

The existing root-level API/auth files remain deliberately intact because they contain user work. Migrate them with their tests when implementing auth; do not introduce re-export shims or two parallel auth systems. New directories should hold real code, not empty placeholder folders.

## Dependency boundaries

- `app` composes features and shared modules.
- `features/<feature>` owns its API operations, pages, feature-specific components, hooks and types. Add these subfolders only when needed.
- `shared` must not import `features` or `app`.
- Features should not reach into another feature's private implementation. Promote genuinely shared transport/UI helpers when a second real consumer needs them.
- Use `@/` for cross-layer imports, relative imports inside a feature. Vite and TypeScript resolve the same alias.
- Keep tests beside their subject. Do not add generic repository/service/factory layers for ordinary HTTP requests.

## State ownership

| State | Owner |
| --- | --- |
| API health/current user/server resources | TanStack Query |
| URL, navigation, route boundaries | TanStack Router |
| Shared client-only UI state | Zustand |
| Password fields, form inputs, focus | Component state |
| Authentication transport credential | Dedicated auth session store in the future auth stage |

The initial Zustand store powers the connection-details disclosure and has no persistence. No passwords, tokens, or API responses belong in the UI store. Existing auth Context is not mounted; its later replacement must be atomic rather than duplicated.

## Teal design system

All colors come from `src/index.css` semantic Tailwind tokens: background, surface, foreground, muted, primary, primary-hover, primary-foreground, accent, border, danger, success. Teal is the primary/action color; neutral surfaces preserve readability. Red is reserved for errors, not brand decoration.

Use token utilities such as `bg-primary` and `text-muted`, not arbitrary hex colors in components. Foundation is light-mode only; dark mode is not claimed implemented. Use visible focus states, minimum 44px controls, responsive padding, readable text width, status announcements, and a skip link. No image assets are necessary for this architecture/connection screen.

## Environment and delivery

Keep the existing `VITE_API_BASE_URL` convention: it is public build-time configuration, never a place for secrets. Frontend development stays on port 5173 and backend on 5000. Keep existing SPA rewrites for deep links; verify refresh behavior before release. Do not change hosting/CI settings in this stage.

Dependencies were declared but not installed. The existing lockfile is intentionally not fabricated or manually regenerated; `npm install` must synchronize it before `npm ci` can be used. Review resolved versions and compatibility, then retain the updated lockfile.

## Verification checklist

- [x] Add provider/router composition and feature/shared boundaries.
- [x] Wire TanStack Query into the real health check.
- [x] Add Zustand UI interaction and a unit test.
- [x] Configure Tailwind v4 semantic teal tokens and TypeScript/Vite aliases.
- [x] Preserve existing auth code and API tests.
- [ ] Install dependencies and synchronize lockfile.
- [ ] Run unit tests and TypeScript/production build.
- [ ] Start dev server; verify health success, unreachable backend, invalid/missing API config, refresh action, details toggle and unknown route.
- [ ] Check keyboard/focus, 320px viewport, console/network errors and existing auth-test regressions.
- [ ] Confirm deep-link refresh with the target host. No deployment is authorized.

User commands from `serpant-fe/`:

```bash
npm install
npm test
npm run build
npm run dev
```

Do not call the foundation verified until these checks and the browser checks have actually passed.
