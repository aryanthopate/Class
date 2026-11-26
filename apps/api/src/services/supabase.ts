import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getApiEnv } from "../env.js";

/**
 * User-scoped Supabase client: passes the caller's JWT so Postgres RLS applies.
 */
export function createUserSupabaseClient(jwt: string): SupabaseClient {
  const env = getApiEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY must be configured on the API server.");
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    global: {
      headers: {
        Authorization: `Bearer ${jwt}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

let serviceClient: SupabaseClient | null = null;

/**
 * Service-role Supabase client: bypasses RLS.
 * ONLY call after explicit server-side authorization checks.
 */
export function getServiceSupabaseClient(): SupabaseClient {
  if (serviceClient) return serviceClient;
  const env = getApiEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured on the API server."
    );
  }
  serviceClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return serviceClient;
}
