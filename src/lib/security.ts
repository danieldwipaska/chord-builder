import "server-only";
import type { NextRequest } from "next/server";

/**
 * Verifies same-origin requests for state-changing API endpoints (CSRF defense-in-depth).
 */
export function verifySameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");

  if (!host) {
    return false;
  }

  const normalizedHost = host.split(",")[0]?.trim().toLowerCase();
  if (!normalizedHost) {
    return false;
  }

  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === normalizedHost;
    } catch {
      return false;
    }
  }

  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      return refererHost === normalizedHost;
    } catch {
      return false;
    }
  }

  // Non-browser clients without Origin/Referer must still satisfy auth cookies or fail auth.
  // For browser POST/PATCH/DELETE calls, Origin is always sent; allow missing Origin only on same-site fetch if Sec-Fetch-Site is same-origin.
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  return true;
}

export function hasJsonContentType(request: NextRequest): boolean {
  const contentType = request.headers.get("content-type") || "";
  return contentType.toLowerCase().includes("application/json");
}

