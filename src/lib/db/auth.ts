import crypto from "node:crypto";
import type { NextRequest } from "next/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface AuthenticatedUser {
  userId: string;
}

export type AuthCheckResult =
  | { authenticated: true; user: AuthenticatedUser }
  | { authenticated: false; status: 401; error: string };

export type OwnershipCheckResult =
  | { allowed: true }
  | { allowed: false; status: 403; error: string };

function verifySignedToken(
  token: string,
  secret: string
): AuthenticatedUser | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [userId, providedSig] = parts;
  if (!UUID_REGEX.test(userId) || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(userId)
    .digest("hex");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  return { userId };
}

export function createSignedUserToken(userId: string, secret: string): string {
  if (!UUID_REGEX.test(userId)) {
    throw new Error("userId must be a valid UUID");
  }
  const sig = crypto
    .createHmac("sha256", secret)
    .update(userId)
    .digest("hex");
  return `${userId}.${sig}`;
}

/**
 * Enforces authenticated user identity via HMAC-signed Bearer token or session cookie.
 * Never invents or falls back to a default user when credentials are missing or invalid.
 */
export function authenticateRequest(req: NextRequest): AuthCheckResult {
  const secret = process.env.AUTH_SESSION_SECRET?.trim() ?? "";
  if (!secret) {
    return {
      authenticated: false,
      status: 401,
      error:
        "Authentication is required for private resources (AUTH_SESSION_SECRET not configured).",
    };
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const cookieToken = req.cookies.get("safeshift_session")?.value?.trim() ?? "";

  const token = bearerToken || cookieToken;
  if (!token) {
    return {
      authenticated: false,
      status: 401,
      error: "Authentication credentials required.",
    };
  }

  const verified = verifySignedToken(token, secret);
  if (!verified) {
    return {
      authenticated: false,
      status: 401,
      error: "Invalid or expired authentication token.",
    };
  }

  return { authenticated: true, user: verified };
}

/**
 * Enforces strict resource ownership for private contacts, photos, and trips.
 */
export function enforceResourceOwnership(
  resourceOwnerId: string | null | undefined,
  authenticatedUserId: string
): OwnershipCheckResult {
  if (!resourceOwnerId || resourceOwnerId !== authenticatedUserId) {
    return {
      allowed: false,
      status: 403,
      error: "Forbidden: you do not own this private resource.",
    };
  }
  return { allowed: true };
}
