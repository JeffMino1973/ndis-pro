import { createClientFromRequest } from 'npm:@base44/sdk@0.8.78';

// Records an app audit-trail entry. The actor is always taken from the signed-in
// session on the server, so a client can only describe the event, never claim
// who performed it.
const ACTIONS = ['create', 'update', 'delete', 'view', 'export'];
const CATEGORIES = [
  'record_change', 'access_denied', 'role_change', 'assignment_change',
  'approval', 'export', 'policy_change', 'security_config', 'other',
];
const RESULTS = ['allowed', 'denied', 'failure'];

const str = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') {
      // Audit entries are admin-only; record the refused attempt with the server-derived actor.
      await base44.asServiceRole.entities.AuditLog.create({
        action: 'update',
        event_category: 'access_denied',
        result: 'denied',
        entity_type: 'AuditLog',
        entity_name: user.email || '',
        performed_by: user.email || 'unknown',
        performed_by_name: user.full_name || '',
        actor_role: user.role,
        details: 'Refused: recording audit events requires an admin',
        source: 'backend_function',
        correlation_id: crypto.randomUUID(),
        occurred_at: new Date().toISOString(),
        reviewed: false,
      }).catch(() => {});
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = ACTIONS.includes(body.action) ? body.action : null;
    const entityType = str(body.entity_type, 100).trim();
    if (!action || !entityType) {
      return Response.json({ error: 'action and entity_type are required' }, { status: 400 });
    }

    await base44.asServiceRole.entities.AuditLog.create({
      action,
      entity_type: entityType,
      entity_id: str(body.entity_id, 100),
      entity_name: str(body.entity_name, 200),
      details: str(body.details, 300),
      event_category: CATEGORIES.includes(body.event_category) ? body.event_category : 'record_change',
      result: RESULTS.includes(body.result) ? body.result : 'allowed',
      source: str(body.source, 40) || 'app',
      performed_by: user.email || 'unknown',
      performed_by_name: user.full_name || 'Unknown User',
      actor_role: user.role || 'user',
      correlation_id: crypto.randomUUID(),
      occurred_at: new Date().toISOString(),
      reviewed: false,
    });

    return Response.json({ ok: true });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: 'Could not record audit event' }, { status: 500 });
  }
}