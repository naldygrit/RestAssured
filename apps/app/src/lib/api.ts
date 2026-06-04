/**
 * Authenticated API client — Session 5 scaffold.
 *
 * apiFetch wraps fetch with:
 *   1. Authorization: Bearer <access_token> header injection
 *   2. 401 → silentRefresh → single retry (access token expiry handling)
 *   3. credentials: "include" so the HttpOnly refresh cookie is sent
 *
 * Wired to UI components in Session 6 alongside the connexion page.
 * All Django API endpoints go through this wrapper.
 *
 * Pattern adapted from didactik-portal/src/portal/shared/api.ts.
 */

import { getAccessToken, silentRefresh, setAccessToken } from "./auth";

export async function apiFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const token = getAccessToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(input, {
    ...init,
    credentials: "include",
    headers,
  });

  // Not a 401 — return as-is (success or other error for caller to handle)
  if (response.status !== 401) return response;

  // Access token expired — attempt one silent refresh via the HttpOnly cookie
  const newToken = await silentRefresh();
  if (!newToken) return response; // Refresh failed → caller receives 401

  setAccessToken(newToken);
  headers.set("Authorization", `Bearer ${newToken}`);
  return fetch(input, { ...init, credentials: "include", headers });
}
