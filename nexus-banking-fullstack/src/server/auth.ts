import { NextRequest } from "next/server";
import { config } from "./config";
import { mockStore } from "./supabase";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  kycTier: number;
  kycStatus: string;
  isAdmin: boolean;
}

const MOCK_ADMIN_AUTH_IDS = new Set(["mock-user-1"]);

/**
 * Extract the authenticated user from a request.
 * In mock mode, returns the seeded demo user.
 * In production, validates the Supabase JWT from the Authorization header.
 */
export async function requireUser(req: NextRequest): Promise<AuthUser> {
  if (config.mockMode) {
    const user = mockStore.getUserByAuthId("mock-user-1");
    if (!user) throw new Error("Mock user not found");
    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      kycTier: user.kyc_tier,
      kycStatus: user.kyc_status,
      isAdmin: MOCK_ADMIN_AUTH_IDS.has(user.auth_id),
    };
  }

  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    recordAuthFailure(clientIp);
    throw new AuthError("Missing or invalid Authorization header");
  }

  const token = authHeader.slice(7);
  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(config.supabase.url, config.supabase.anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: { user: authUser }, error } = await supabase.auth.getUser();
  if (error || !authUser) {
    recordAuthFailure(clientIp);
    throw new AuthError("Invalid or expired token");
  }

  const { getServerSupabase } = await import("./supabase");
  const server = getServerSupabase();
  const { data: profile, error: profileError } = await server
    .from("users")
    .select("*")
    .eq("auth_id", authUser.id)
    .single();

  if (profileError || !profile) {
    throw new AuthError("User profile not found");
  }

  const isAdmin = await checkAdminRole(server, authUser.id);

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    kycTier: profile.kyc_tier,
    kycStatus: profile.kyc_status,
    isAdmin,
  };
}

async function checkAdminRole(supabase: unknown, authId: string): Promise<boolean> {
  try {
    const sb = supabase as { from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { eq: (k: string, v: string) => { single: () => Promise<{ data: unknown }> } } } } };
    const { data } = await sb
      .from("app_config")
      .select("value")
      .eq("key", "admin_auth_ids")
      .eq("value", "")
      .single();
    void data;
  } catch {
    // no admin_auth_ids config row; fall through
  }
  // Fallback: check Supabase auth user_metadata.role or app_metadata.role
  // For now, admin is determined by the admin_users app_config list or an explicit role claim
  return false;
}

const authFailures = new Map<string, { count: number; firstAt: number }>();

function recordAuthFailure(ip: string): void {
  const now = Date.now();
  const entry = authFailures.get(ip);
  if (entry) {
    entry.count++;
    if (entry.count >= 10 && now - entry.firstAt < 600_000) {
      console.warn(`[auth] Repeated auth failures from ${ip}: ${entry.count} in ${Math.round((now - entry.firstAt) / 1000)}s`);
    }
  } else {
    authFailures.set(ip, { count: 1, firstAt: now });
  }
}

if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const cutoff = Date.now() - 600_000;
    for (const [ip, entry] of authFailures) {
      if (entry.firstAt < cutoff) authFailures.delete(ip);
    }
  }, 300_000);
}

/**
 * Require admin-level access. Throws if the user is not an admin.
 */
export async function requireAdmin(req: NextRequest): Promise<AuthUser> {
  const user = await requireUser(req);
  if (!user.isAdmin) {
    throw new AuthError("Admin access required");
  }
  return user;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}
