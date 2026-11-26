import { getServiceSupabaseClient } from "./supabase.js";

export async function writeApiAudit(params: {
  institutionId: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  meta?: Record<string, unknown>;
}) {
  const supabase = getServiceSupabaseClient();
  const { error } = await supabase.from("audit_logs").insert({
    institution_id: params.institutionId,
    actor_id: params.actorId,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    meta: params.meta ?? {},
  });
  if (error) {
    console.error("Audit log insert failed:", error.message);
  }
}
