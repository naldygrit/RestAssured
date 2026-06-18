/**
 * User role enum — mirrors Django UserProfile.Role (Session 5 model).
 * Used for role-based routing and API permission checks.
 */
export enum UserRole {
  FAMILY_USER = "family_user",
  NOTAIRE = "notaire",
  MJPM_PRACTITIONER = "mjpm_practitioner",
  HEIR = "heir",
  ADMIN_STAFF = "admin_staff",
}

/** JWT payload shape returned by /api/v1/auth/token/ */
export interface JwtPayload {
  user_id: number;
  email: string;
  role: UserRole | null; // null for superusers without a UserProfile
  exp: number;
  iat: number;
}

/** Response from GET /api/v1/auth/me/ */
export interface MeResponse {
  id: number;
  email: string;
  is_superuser: boolean;
  role: UserRole | null;
}
