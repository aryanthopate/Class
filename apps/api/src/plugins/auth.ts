import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { UserProfile } from "@classefy/shared";
import { getApiEnv } from "../env.js";
import { createUserSupabaseClient } from "../services/supabase.js";

export interface AuthenticatedContext {
  userId: string;
  email: string | null;
  jwt: string;
  profile: UserProfile;
}

declare module "fastify" {
  interface FastifyRequest {
    auth?: AuthenticatedContext;
  }
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

let jwksCache: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks() {
  if (jwksCache) return jwksCache;
  const env = getApiEnv();
  const jwksUrl =
    env.SUPABASE_JWKS_URL ??
    (env.SUPABASE_URL ? `${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json` : null);
  if (!jwksUrl) return null;
  jwksCache = createRemoteJWKSet(new URL(jwksUrl));
  return jwksCache;
}

async function authPluginImpl(app: FastifyInstance) {
  app.decorate(
    "authenticate",
    async function authenticate(request: FastifyRequest, reply: FastifyReply) {
      const authHeader = request.headers.authorization;
      if (!authHeader?.startsWith("Bearer ")) {
        return reply.code(401).send({ error: "Missing or invalid Authorization header" });
      }

      const token = authHeader.slice(7).trim();
      if (!token) {
        return reply.code(401).send({ error: "Empty bearer token" });
      }

      const jwks = getJwks();
      if (!jwks && !getApiEnv().SUPABASE_JWT_SECRET) {
        return reply.code(503).send({
          error: "Authentication service is not configured yet (missing SUPABASE_URL / JWKS).",
        });
      }

      let sub: string | undefined;
      let email: string | null = null;

      try {
        if (jwks) {
          try {
            const { payload } = await jwtVerify(token, jwks, {
              algorithms: ["RS256", "ES256"],
            });
            sub = payload.sub;
            email = typeof payload.email === "string" ? payload.email : null;
          } catch {
            // Fallback to HS256 if project issues legacy HS256 JWTs
            const secret = getApiEnv().SUPABASE_JWT_SECRET;
            if (!secret) throw new Error("No HS256 fallback");
            const { payload } = await jwtVerify(
              token,
              new TextEncoder().encode(secret),
              { algorithms: ["HS256"] }
            );
            sub = payload.sub;
            email = typeof payload.email === "string" ? payload.email : null;
          }
        } else {
          const secret = getApiEnv().SUPABASE_JWT_SECRET!;
          const { payload } = await jwtVerify(
            token,
            new TextEncoder().encode(secret),
            { algorithms: ["HS256"] }
          );
          sub = payload.sub;
          email = typeof payload.email === "string" ? payload.email : null;
        }
      } catch {
        return reply.code(401).send({ error: "Invalid or expired JWT" });
      }

      if (!sub) {
        return reply.code(401).send({ error: "JWT missing subject claim" });
      }

      // Load caller profile using user-scoped client (RLS applies)
      const supabase = createUserSupabaseClient(token);
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("id, institution_id, role, full_name, email, avatar_url, is_active, approval_status")
        .eq("id", sub)
        .single();

      if (error || !profile) {
        return reply.code(401).send({ error: "User profile not found" });
      }

      if (profile.approval_status === "pending") {
        return reply.code(403).send({
          error: "Account review in progress. Waiting for approval.",
          code: "ACCOUNT_PENDING",
        });
      }

      if (!profile.is_active || profile.approval_status === "rejected") {
        return reply.code(403).send({ error: "Account is deactivated or rejected" });
      }

      request.auth = {
        userId: sub,
        email,
        jwt: token,
        profile: profile as UserProfile,
      };
    }
  );
}

export const authPlugin = fp(authPluginImpl, { name: "auth-plugin" });
