import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const isAdmin = user.role === 'admin';

    // A participant may only refresh their own access; an admin may refresh one login or everyone.
    const targets = isAdmin ? (body.userEmail ? [body.userEmail] : null) : [user.email];

    const today = new Date().toISOString().slice(0, 10);
    const { items: grants } = await base44.asServiceRole.entities.ParticipantAccess.filter({ status: 'Active' }, { limit: 500 });
    const users = await base44.asServiceRole.entities.User.list();

    // Only grants approved by an admin may grant portal access.
    const adminEmails = new Set(
      (users || [])
        .filter((u) => u.role === 'admin' && u.email)
        .map((u) => u.email.trim().toLowerCase())
    );
    const valid = (grants || []).filter((g) => {
      const approver = (g.approved_by || '').trim().toLowerCase();
      if (!approver || !adminEmails.has(approver)) return false;
      return (!g.start_date || g.start_date <= today) && (!g.end_date || g.end_date >= today);
    });

    const emails = targets || [...new Set(valid.map((g) => (g.user_email || '').trim().toLowerCase()).filter(Boolean))];

    let updated = 0;
    for (const raw of emails) {
      const email = (raw || '').trim().toLowerCase();
      if (!email) continue;
      const u = users.find((x) => (x.email || '').trim().toLowerCase() === email);
      if (!u) continue;

      const mine = valid.filter((g) => (g.user_email || '').trim().toLowerCase() === email);
      const ids = [...new Set(mine.map((g) => g.participant_id).filter(Boolean))];

      let names = [];
      if (ids.length) {
        const { items: parts } = await base44.asServiceRole.entities.Participant.filter({ id: { $in: ids } }, { limit: 200 });
        names = (parts || []).map((p) => p.name).filter(Boolean);
      }

      const before = JSON.stringify(u.portal_participant_ids || []);
      if (before === JSON.stringify(ids)) continue;

      await base44.asServiceRole.entities.User.update(u.id, {
        portal_participant_ids: ids,
        portal_participant_names: names,
      });

      await base44.asServiceRole.entities.AuditLog.create({
        action: 'update',
        event_category: 'assignment_change',
        result: 'allowed',
        entity_type: 'ParticipantAccess',
        entity_name: email,
        performed_by: user.email,
        performed_by_name: user.full_name || '',
        actor_role: user.role,
        details: `Participant portal access now covers ${ids.length} participant(s)`,
        source: 'backend_function',
        correlation_id: crypto.randomUUID(),
        occurred_at: new Date().toISOString(),
        reviewed: false,
      }).catch(() => {});
      updated++;
    }

    return Response.json({ updated });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}