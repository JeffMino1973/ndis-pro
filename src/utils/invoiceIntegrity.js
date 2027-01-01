import { ndisRateFor, ndisItemFor } from "@/utils/ndisItems";

const money = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Integrity checks for an invoice before it is sent / claimed.
 * Returns an array of { level: "error" | "warn", message }.
 * Nothing is modified — callers decide whether to block or just show the flags.
 */
export function validateInvoice(invoice, allInvoices = [], participants = []) {
  const issues = [];
  const lines = invoice.line_items || [];

  if (invoice.status !== "Draft") {
    if (!invoice.participant_ndis_number) issues.push({ level: "error", message: "Missing participant NDIS number." });
    if (!invoice.plan_manager_email) issues.push({ level: "error", message: "Missing invoice recipient (plan manager email)." });
  }

  lines.forEach((l, i) => {
    const label = `Line ${i + 1}${l.date ? ` (${l.date})` : ""}`;
    const code = l.support_item_code;
    const date = l.date || invoice.issue_date;

    if (!code) {
      issues.push({ level: "error", message: `${label}: no support item code.` });
    } else if (!ndisItemFor(code, date)) {
      issues.push({ level: "error", message: `${label}: support item ${code} is not a valid NDIS item for ${date}.` });
    } else {
      const limit = ndisRateFor(code, date);
      if (limit != null && Number(l.rate) > limit + 0.005) {
        issues.push({ level: "error", message: `${label}: rate $${l.rate} exceeds the NDIS price limit of $${limit} for ${date}.` });
      }
    }

    const expected = money((Number(l.hours) || 0) * (Number(l.rate) || 0));
    if (l.amount != null && Math.abs(money(l.amount) - expected) > 0.01) {
      issues.push({ level: "warn", message: `${label}: amount $${l.amount} does not equal hours × rate ($${expected}).` });
    }

    // Duplicate claim: same participant, date and support code on another non-draft invoice
    if (code && date && invoice.participant_name) {
      const dup = allInvoices.find((inv) =>
        inv.id !== invoice.id &&
        inv.status !== "Draft" &&
        (inv.participant_name || "").toLowerCase() === (invoice.participant_name || "").toLowerCase() &&
        (inv.line_items || []).some((x) => x.date === date && x.support_item_code === code)
      );
      if (dup) {
        issues.push({ level: "error", message: `${label}: ${date} ${code} is already billed on invoice ${dup.invoice_number || dup.id}.` });
      }
    }
  });

  const lineSum = money(lines.reduce((a, l) => a + (Number(l.amount) || 0), 0));
  if (invoice.total != null && lines.length > 0 && Math.abs(money(invoice.total) - lineSum) > 0.01) {
    issues.push({ level: "warn", message: `Invoice total $${invoice.total} does not match the line items ($${lineSum}).` });
  }

  // Participant plan management mismatch
  const p = participants.find((x) => (x.name || "").toLowerCase() === (invoice.participant_name || "").toLowerCase());
  if (p && p.plan_type === "NDIA Managed" && invoice.plan_manager_email) {
    issues.push({ level: "warn", message: "Participant is NDIA Managed — claims go to the NDIA, not a plan manager email." });
  }
  if (p && p.plan_type === "Plan Managed" && invoice.status !== "Draft" && !invoice.plan_manager_email) {
    issues.push({ level: "error", message: "Participant is Plan Managed — a plan manager email is required." });
  }

  return issues;
}