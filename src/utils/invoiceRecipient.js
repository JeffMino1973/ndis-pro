// Plan manager invoicing contact changes for shifts from 21/12/2026 onward.
export const INVOICE_EMAIL_PREVIOUS = "invoices@planhero.com.au";
export const INVOICE_EMAIL_CURRENT = "invoices@leapin.com.au";
export const INVOICE_EMAIL_CUTOVER_DATE = "2026-12-21";

// Recipient for an invoice covering shifts with these dates (yyyy-MM-dd).
// Any shift dated 21/12/2026 or later goes to Leapin; earlier shifts go to PlanHero.
export function invoiceRecipientEmail(dates, fallback = "") {
  const list = (dates || []).filter(Boolean);
  if (!list.length) return fallback;
  return list.some((d) => d >= INVOICE_EMAIL_CUTOVER_DATE) ? INVOICE_EMAIL_CURRENT : INVOICE_EMAIL_PREVIOUS;
}