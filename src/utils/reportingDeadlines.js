/**
 * NDIS reporting deadlines for incidents, complaints and restrictive practices.
 */

const iso = (d) => d.toISOString().slice(0, 10);

/** Add n business days (Mon–Fri) to a yyyy-mm-dd date string. */
export function addBusinessDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00`);
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) added += 1;
  }
  return iso(d);
}

/** NDIS Commission notification deadline for a reportable incident. */
export function incidentNotificationDue(incident) {
  const base = incident.incident_date || iso(new Date());
  const urgent = ["Death", "Serious Injury"].includes(incident.reportable_category) ||
    incident.incident_type === "Death";
  return urgent ? addBusinessDays(base, 1) : addBusinessDays(base, 5);
}

/** Complaint acknowledgement deadline — 5 business days from receipt. */
export function complaintAckDue(dateReceived) {
  if (!dateReceived) return "";
  return addBusinessDays(dateReceived, 5);
}

/**
 * Whether a restrictive practice episode had a valid authorisation in place
 * on the episode date. Returns { authorised, reason }.
 */
export function restrictivePracticeAuthorisation(record) {
  const date = record.episode_date || "";
  if (!record.authorised_by) return { authorised: false, reason: "No authorisation recorded" };
  if (record.authorisation_date && date && record.authorisation_date > date) {
    return { authorised: false, reason: "Authorisation dated after the episode" };
  }
  if (record.authorisation_expiry && date && record.authorisation_expiry < date) {
    return { authorised: false, reason: `Authorisation expired ${record.authorisation_expiry}` };
  }
  return { authorised: true, reason: "" };
}