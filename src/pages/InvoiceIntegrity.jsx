import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { ShieldCheck, Loader2, AlertTriangle, CheckCircle2, DollarSign, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import { validateInvoice } from "@/utils/invoiceIntegrity";
import { logAudit } from "@/utils/auditLog";

const money = (n) => `$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InvoiceIntegrity() {
  const [invoices, setInvoices] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("issues");
  const [paying, setPaying] = useState(null);
  const [payForm, setPayForm] = useState({ amount: "", date: "", reference: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [inv, p] = await Promise.all([
      base44.entities.Invoice.list("-issue_date"),
      base44.entities.Participant.list(),
    ]);
    setInvoices(inv || []);
    setParticipants(p || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const checked = useMemo(
    () => invoices.map((inv) => ({ inv, issues: validateInvoice(inv, invoices, participants) })),
    [invoices, participants]
  );

  const withIssues = checked.filter((c) => c.issues.length > 0);
  const outstanding = invoices.filter((i) => ["Sent", "Overdue"].includes(i.status));
  const paidTotal = invoices.filter((i) => i.status === "Paid").reduce((a, i) => a + (Number(i.paid_amount || i.total) || 0), 0);
  const outstandingTotal = outstanding.reduce((a, i) => a + (Number(i.total) || 0), 0);

  const openPayment = (inv) => {
    setPaying(inv);
    setPayForm({ amount: String(inv.total ?? ""), date: new Date().toISOString().slice(0, 10), reference: inv.claim_reference || "" });
  };

  const savePayment = async () => {
    if (!payForm.amount || !payForm.date) return;
    setSaving(true);
    const me = await base44.auth.me();
    await base44.entities.Invoice.update(paying.id, {
      status: "Paid",
      paid_amount: Number(payForm.amount),
      paid_date: payForm.date,
      claim_reference: payForm.reference.trim(),
      payment_history: [...(paying.payment_history || []), { at: new Date().toISOString(), by: me?.email || "", action: "Payment recorded", amount: Number(payForm.amount) }],
    });
    await logAudit("update", "Invoice", paying.id, paying.invoice_number || "", `Payment recorded ${money(payForm.amount)}`);
    await load();
    setSaving(false);
    setPaying(null);
  };

  const recordRejection = async (inv) => {
    const reason = window.prompt("Why was this claim rejected / not paid in full?");
    if (!reason || !reason.trim()) return;
    const me = await base44.auth.me();
    await base44.entities.Invoice.update(inv.id, {
      rejection_reason: reason.trim(),
      payment_history: [...(inv.payment_history || []), { at: new Date().toISOString(), by: me?.email || "", action: `Rejected: ${reason.trim()}` }],
    });
    await logAudit("update", "Invoice", inv.id, inv.invoice_number || "", `Claim rejected: ${reason.trim()}`);
    await load();
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  const visible = checked.filter(({ inv, issues }) => {
    if (filter === "issues") return issues.length > 0;
    if (filter === "outstanding") return ["Sent", "Overdue"].includes(inv.status);
    if (filter === "paid") return inv.status === "Paid";
    if (filter === "rejected") return !!inv.rejection_reason;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><ShieldCheck size={20} className="text-primary" /></div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Claims & Invoicing Integrity</h2>
          <p className="text-muted-foreground text-sm">Price-limit checks, duplicate-claim detection and payment tracking</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Outstanding", value: money(outstandingTotal) },
          { label: "Paid", value: money(paidTotal) },
          { label: "Awaiting payment", value: outstanding.length },
          { label: "Invoices with issues", value: withIssues.length },
        ].map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-2xl p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
            <p className="text-xl font-black mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "issues", label: "With issues" },
          { id: "outstanding", label: "Awaiting payment" },
          { id: "rejected", label: "Rejected" },
          { id: "paid", label: "Paid" },
          { id: "all", label: "All invoices" },
        ].map((f) => (
          <Button key={f.id} size="sm" variant={filter === f.id ? "default" : "outline"} onClick={() => setFilter(f.id)} className="rounded-xl text-xs font-bold">{f.label}</Button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">
          {filter === "issues" ? "No integrity issues found." : "No invoices here."}
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map(({ inv, issues }) => (
            <div key={inv.id} className="bg-card border border-border rounded-2xl p-4 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-black text-sm">{inv.invoice_number || "—"} · {inv.participant_name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Issued {formatDate(inv.issue_date) || "—"} · {money(inv.total)} · {inv.status}
                    {inv.paid_date ? ` · paid ${formatDate(inv.paid_date)} (${money(inv.paid_amount)})` : ""}
                    {inv.claim_reference ? ` · ref ${inv.claim_reference}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {["Sent", "Overdue"].includes(inv.status) && (
                    <Button size="sm" variant="outline" onClick={() => openPayment(inv)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1"><DollarSign size={11} /> Record payment</Button>
                  )}
                  {inv.status !== "Draft" && inv.status !== "Paid" && (
                    <Button size="sm" variant="outline" onClick={() => recordRejection(inv)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1 text-rose-600"><XCircle size={11} /> Rejected</Button>
                  )}
                </div>
              </div>

              {inv.rejection_reason && (
                <p className="text-[11px] font-bold text-rose-700">Rejected: {inv.rejection_reason}</p>
              )}

              {issues.length === 0 ? (
                <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1"><CheckCircle2 size={12} /> No integrity issues</p>
              ) : (
                <ul className="space-y-1">
                  {issues.map((i, k) => (
                    <li key={k} className={`text-[11px] font-bold flex items-start gap-1.5 ${i.level === "error" ? "text-rose-700" : "text-amber-700"}`}>
                      <AlertTriangle size={11} className="mt-0.5 shrink-0" /> {i.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {paying && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setPaying(null)}>
          <div className="bg-card rounded-2xl border border-border max-w-sm w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div>
              <p className="font-black">Record payment</p>
              <p className="text-xs text-muted-foreground">{paying.invoice_number} · {paying.participant_name}</p>
            </div>
            <div>
              <label className="text-[11px] font-bold text-muted-foreground">Amount paid</label>
              <Input type="number" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="text-[11px] font-bold text-muted-foreground">Paid date</label>
              <Input type="date" value={payForm.date} onChange={(e) => setPayForm({ ...payForm, date: e.target.value })} className="mt-1" />
            </div>
            <div>
              <label className="text-[11px] font-bold text-muted-foreground">Remittance reference</label>
              <Input value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} className="mt-1" />
            </div>
            <div className="flex gap-2">
              <Button onClick={savePayment} disabled={saving} className="rounded-xl font-bold flex-1">{saving ? "Saving..." : "Save Payment"}</Button>
              <Button variant="outline" onClick={() => setPaying(null)} className="rounded-xl font-bold">Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}