import { base44 } from "@/api/base44Client";

/**
 * Log a security / activity event.
 * Never pass passwords, tokens, or raw participant / health details in `details`.
 *
 * @param {string} action - 'create' | 'update' | 'delete' | 'view' | 'export'
 * @param {string} entityType - e.g. 'Participant', 'PayslipRecord', 'Incident'
 * @param {string} entityId - the record ID
 * @param {string} entityName - short record label
 * @param {string} details - extra context (capped, no sensitive payload)
 * @param {object} opts - { category, result, source }
 */
export async function logAudit(action, entityType, entityId = "", entityName = "", details = "", opts = {}) {
  try {
    const user = await base44.auth.me();
    await base44.entities.AuditLog.create({
      action,
      entity_type: entityType,
      entity_id: entityId,
      entity_name: entityName,
      performed_by: user?.email || "unknown",
      performed_by_name: user?.full_name || "Unknown User",
      actor_role: user?.role || "unknown",
      details: (details || "").slice(0, 300),
      event_category: opts.category || "record_change",
      result: opts.result || "allowed",
      source: opts.source || "app",
      correlation_id: (globalThis.crypto?.randomUUID?.() || `${Date.now()}`),
      occurred_at: new Date().toISOString(),
      reviewed: false,
    });
  } catch (e) {
    // Silently fail — never block the main action
    console.warn("Audit log failed:", e);
  }
}