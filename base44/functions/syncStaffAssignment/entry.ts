import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const { staffId } = await req.json().catch(() => ({}));
    if (!staffId) return Response.json({ error: 'staffId is required' }, { status: 400 });

    const staff = await base44.asServiceRole.entities.StaffMember.get(staffId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!staff) return Response.json({ error: 'Staff member not found' }, { status: 404 });

    const email = (staff.email || '').trim().toLowerCase();
    const ids = Array.isArray(staff.linked_participant_ids) ? staff.linked_participant_ids : [];

    // Resolve participant names too, so name-based records (shifts, shift notes) can be scoped
    let names = [];
    if (ids.length) {
      const { items } = await base44.asServiceRole.entities.Participant.filter({ id: { $in: ids } }, { limit: 200 });
      names = items.map((p) => p.name).filter(Boolean);
    }

    if (!email) return Response.json({ synced: false, reason: 'no_email' });

    const users = await base44.asServiceRole.entities.User.list();
    const match = users.find((u) => (u.email || '').toLowerCase() === email);
    if (!match) return Response.json({ synced: false, reason: 'no_login' });

    await base44.asServiceRole.entities.User.update(match.id, {
      assigned_participant_ids: ids,
      assigned_participant_names: names,
    });

    return Response.json({ synced: true, email, participantCount: ids.length });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}