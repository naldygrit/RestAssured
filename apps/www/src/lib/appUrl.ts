// Base URL for the vault app (app.restassured.fr). Overridable via
// NEXT_PUBLIC_APP_URL so local dev can point the marketing-site links at a
// running app instance (e.g. http://localhost:3001). Defaults to production.
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.restassured.fr";
