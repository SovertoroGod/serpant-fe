/**
 * Tab-scoped JSON storage used to keep a signed-in session across a page
 * refresh. `sessionStorage` is deliberate: the credential survives reloads in
 * this tab but disappears when the tab closes and is never shared with other
 * tabs or kept in long-lived `localStorage`.
 *
 * Every helper swallows storage errors: private mode, sandboxed frames and
 * non-browser test environments can all deny access.
 */

export function readSessionJson(key: string): unknown {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function writeSessionJson(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable or full; the session simply will not survive a reload.
  }
}

export function removeSessionJson(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Nothing to clean up.
  }
}
