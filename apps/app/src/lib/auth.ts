/**
 * AUTH ARCHITECTURE NOTE (Session 5):
 * Custom Django SimpleJWT + HttpOnly cookie.
 * Deliberately NOT using Clerk or Auth.js.
 * Rationale: RA's core trust claim is EU-hosted,
 * self-sovereign infrastructure. A US-hosted auth
 * provider (Clerk) would require a GDPR sub-processor
 * disclosure and create an infrastructure dependency
 * that contradicts the product's resilience promise.
 * FranceConnect (DINUM-gated) plugs into this same
 * JWT flow in a later session without architectural changes.
 *
 * Wire-up happens in Session 6 alongside the connexion page and Stripe Identity KYC.
 * Do not import this module from UI components before Session 6 — nothing calls the
 * Django endpoints yet.
 *
 * Pattern adapted from didactik-portal/src/portal/shared/auth.ts.
 *
 * Endpoint map (Django SimpleJWT defaults, confirmed in api/ skeleton):
 *   POST /api/v1/auth/token/      → obtain access + sets HttpOnly refresh cookie
 *   POST /api/v1/auth/refresh/    → silent refresh, returns { access }
 *   POST /api/v1/auth/logout/     → blacklists refresh token
 *
 * Token architecture:
 *   Access token  — short-lived JWT, held in-memory only (never localStorage).
 *   Refresh token — HttpOnly cookie set by Django, never readable by JS.
 *
 * JwtPayload shape is defined in @restassured/types (packages/types/src/user.ts).
 * Import from there — do not redeclare here.
 */

import { jwtDecode } from "jwt-decode";
import type { JwtPayload } from "@restassured/types";

// ---------------------------------------------------------------------------
// In-memory token store
// Access token is never written to localStorage or sessionStorage.
// ---------------------------------------------------------------------------

let _accessToken: string | null = null;

export function getAccessToken(): string | null {
  return _accessToken;
}

export function setAccessToken(token: string | null): void {
  _accessToken = token;
}

export function decodeToken(token: string): JwtPayload {
  return jwtDecode<JwtPayload>(token);
}

// ---------------------------------------------------------------------------
// Session refresh (uses HttpOnly cookie, no JS access to refresh token)
// ---------------------------------------------------------------------------

export async function silentRefresh(): Promise<string | null> {
  const response = await fetch("/api/v1/auth/token/refresh/", {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { access: string };
  return data.access;
}

// ---------------------------------------------------------------------------
// Login / Logout — Session 6 wires these to the connexion page form
// ---------------------------------------------------------------------------

export async function postLogin(
  email: string,
  password: string,
): Promise<string> {
  const response = await fetch("/api/v1/auth/token/", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error("Invalid credentials");
  const data = (await response.json()) as { access: string };
  return data.access;
}

export async function postLogout(): Promise<void> {
  await fetch("/api/v1/auth/logout/", {
    method: "POST",
    credentials: "include",
    headers: { Authorization: `Bearer ${_accessToken ?? ""}` },
  });
  _accessToken = null;
}
