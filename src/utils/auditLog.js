import { base44 } from "@/api/base44Client";

/**
 * Log a security / activity event.
 * Never pass passwords, tokens, or raw participant / health details in `details`.
 * The record is written by the logAuditEvent backend function, which stamps the
 * actor from the signed-in session so the browser cannot set who performed it.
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
    await base44.functions.invoke("logAuditEvent", {
      action,
      entity_type: entityType,
      entity_id: entityId,
      entity_name: entityName,
      details: (details || "").slice(0, 300),
      event_category: opts.category || "record_change",
      result: opts.result || "allowed",
      source: opts.source || "app",
    });
  } catch (e) {
    // Silently fail — never block the main action
    console.warn("Audit log failed:", e);
  }
}