import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // Leave the base URL to the current browser origin by default. The localhost
  // fallback is only appropriate for local development and gets baked into
  // production bundles when the variable is unset at build time.
  baseURL: import.meta.env.VITE_BETTER_AUTH_URL || (typeof window !== "undefined" ? window.location.origin : undefined),
  basePath: "/api/auth",
});
