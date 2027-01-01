/**
 * Safe-allocation check for a worker on a given date.
 * A worker is eligible only when they hold a cleared, in-date NDIS Worker
 * Screening Check, have no excluded screening record, and have an active
 * engagement covering that date.
 *
 * @returns {{ eligible: boolean, blockers: string[] }}
 */
export function checkWorkerEligibility(staffName, dateStr, screenings = [], engagements = []) {
  const blockers = [];
  const name = (staffName || "").trim().toLowerCase();
  const date = dateStr || new Date().toISOString().slice(0, 10);

  const mine = screenings.filter((s) => (s.staff_name || "").trim().toLowerCase() === name);
  const engs = engagements.filter((e) => (e.staff_name || "").trim().toLowerCase() === name);

  const excluded = mine.find((s) => s.status === "Excluded");
  if (excluded) blockers.push(`Excluded: ${excluded.check_type}${excluded.reference_number ? ` (${excluded.reference_number})` : ""}`);

  const ndis = mine.filter((s) => s.check_type === "NDIS Worker Screening Check");
  const clearedNdis = ndis.find(
    (s) => s.status === "Cleared" && (!s.expiry_date || s.expiry_date >= date)
  );
  if (!ndis.length) {
    blockers.push("No NDIS Worker Screening Check on record");
  } else if (!clearedNdis) {
    const latest = ndis.slice().sort((a, b) => (a.expiry_date || "") < (b.expiry_date || "") ? 1 : -1)[0];
    blockers.push(latest.status === "Cleared"
      ? `NDIS Worker Screening Check expired ${latest.expiry_date}`
      : `NDIS Worker Screening Check is ${latest.status.toLowerCase()}`);
  }

  // Other checks that are on record but expired / not cleared
  mine
    .filter((s) => s.check_type !== "NDIS Worker Screening Check" && s.status !== "Cleared" && s.status !== "Excluded")
    .forEach((s) => blockers.push(`${s.check_type} is ${s.status.toLowerCase()}`));

  const active = engs.find(
    (e) => e.status === "Active" &&
      (!e.start_date || e.start_date <= date) &&
      (!e.end_date || e.end_date >= date)
  );
  if (!active) {
    blockers.push(engs.length ? "No active engagement covering this date" : "No engagement record");
  }

  return { eligible: blockers.length === 0, blockers };
}