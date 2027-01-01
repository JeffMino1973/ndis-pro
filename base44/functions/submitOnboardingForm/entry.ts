import { createClientFromRequest } from 'npm:@base44/sdk@0.8.78';

// Public onboarding form endpoint. Access is granted only by the random per-request
// token stored on the OnboardingRequest when the link was emailed. Single use.
const TEXT_FIELDS = [
  'participant_name', 'date_of_birth', 'ndis_number', 'address', 'phone', 'email',
  'primary_disability', 'medical_alerts', 'plan_type', 'plan_coordinator_name',
  'plan_coordinator_email', 'plan_coordinator_phone', 'parent_guardian_name',
  'parent_guardian_phone', 'parent_guardian_email', 'emergency_contact_name',
  'emergency_contact_phone', 'emergency_contact_relationship', 'additional_notes',
  'representative_name', 'representative_relationship', 'consent_signature',
];
const BOOL_FIELDS = [
  'privacy_notice_acknowledged', 'consent_collect_use', 'consent_share_plan_manager', 'consent_photography',
];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (!id || !token) return Response.json({ error: 'Invalid link' }, { status: 400 });

    const record = await base44.asServiceRole.entities.OnboardingRequest.get(id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!record || !record.access_token || record.access_token !== token) {
      return Response.json({ error: 'Invalid link' }, { status: 404 });
    }
    if (record.token_expires_at && new Date(record.token_expires_at).getTime() < Date.now()) {
      return Response.json({ error: 'This form link has expired. Please ask for a new link.' }, { status: 410 });
    }

    if (body.action === 'get') {
      return Response.json({ participant_name: record.participant_name || '', status: record.status || 'Sent' });
    }

    if (record.status === 'Completed') {
      return Response.json({ error: 'This form has already been submitted.' }, { status: 409 });
    }

    const data = body.data && typeof body.data === 'object' ? body.data : {};
    const update: Record<string, unknown> = {};
    for (const field of TEXT_FIELDS) {
      if (typeof data[field] === 'string') update[field] = data[field].slice(0, 2000);
    }
    for (const field of BOOL_FIELDS) {
      if (typeof data[field] === 'boolean') update[field] = data[field];
    }
    update.consent_date = typeof data.consent_date === 'string' && data.consent_date
      ? data.consent_date.slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    update.status = 'Completed';
    update.access_token = '';

    await base44.asServiceRole.entities.OnboardingRequest.update(id, update);
    return Response.json({ ok: true });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    console.error('submitOnboardingForm failed', error);
    return Response.json({ error: 'Could not submit the form.' }, { status: 500 });
  }
}