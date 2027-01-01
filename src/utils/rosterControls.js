/**
 * Rostering and scheduling controls.
 * Pure helpers used by the roster before a shift is saved.
 */

const toMin = (t) => {
  const [h, m] = (t || "0:0").split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Shifts that can never be edited in place because they feed a financial record. */
export function shiftLockReason(shift) {
  if (!shift) return null;
  if (shift.invoiced) return "This shift is on an invoice and is locked.";
  if (shift.payslip_added) return "This shift is on a payslip and is locked.";
  return null;
}

/**
 * Overlap check for the worker and the participant on the same date.
 * Returns a list of human-readable conflict messages.
 */
export function findRosterConflicts(shifts, form, editingId) {
  const conflicts = [];
  if (!form.date || !form.start_time || !form.end_time) return conflicts;
  const start = toMin(form.start_time);
  const end = toMin(form.end_time);
  if (end <= start) {
    conflicts.push("End time must be after the start time.");
    return conflicts;
  }
  const sameDay = (shifts || []).filter(
    (s) => s.id !== editingId &&
      s.date === form.date &&
      !["Cancelled", "No Show"].includes(s.status)
  );
  sameDay.forEach((s) => {
    const sStart = toMin(s.start_time);
    const sEnd = toMin(s.end_time);
    if (!(start < sEnd && sStart < end)) return;
    if (s.staff_name === form.staff_name) {
      conflicts.push(`Double booking: ${s.staff_name} is already rostered ${s.start_time}–${s.end_time} to ${s.participant_name}.`);
    }
    if (s.participant_name === form.participant_name) {
      conflicts.push(`Overlap: ${s.participant_name} already has a shift with ${s.staff_name} at ${s.start_time}–${s.end_time}.`);
    }
  });
  return [...new Set(conflicts)];
}

/** Short summary of what changed between two shift records. */
export function describeShiftChange(before, after) {
  if (!before) return "Shift created";
  const fields = [
    ["staff_name", "Worker"],
    ["participant_name", "Participant"],
    ["date", "Date"],
    ["start_time", "Start"],
    ["end_time", "End"],
    ["status", "Status"],
    ["support_item_code", "Support item"],
    ["hourly_rate", "Rate"],
    ["program_type", "Program"],
  ];
  const parts = [];
  fields.forEach(([key, label]) => {
    const a = before[key] ?? "";
    const b = after[key] ?? "";
    if (String(a) !== String(b)) parts.push(`${label}: ${a || "—"} → ${b || "—"}`);
  });
  return parts.length ? parts.join("; ") : "No field changes";
}