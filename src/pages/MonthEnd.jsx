import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { CalendarCheck, Loader2, AlertTriangle, CheckCircle2, Lock, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import { validateInvoice } from "@/utils/invoiceIntegrity";
import { logAudit } from "@/utils/auditLog";

const money = (n) => `$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function MonthEnd() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [shifts, setShifts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [notes, setNotes] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [closes, setCloses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notesText, setNotesText] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [s, i, p, n, part, c] = await Promise.all([
      base44.entities.Shift.list("-date", 1000),
      base44.entities.Invoice.list("-issue_date"),
      base44.entities.PayslipRecord.list("-date_from", 500),
      base44.entities.ShiftNote.list("-shift_date", 500),
      base44.entities.Participant.list(),
      base44.entities.MonthEndClose.list("-month"),
    ]);
    setShifts(s || []); setInvoices(i || []); setPayslips(p || []); setNotes(n || []);
    setParticipants(part || []); setCloses(c || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const monthStart = `${month}-01`;
  const monthEnd = new Date(new Date(`${month}-01T00:00:00`).getFullYear(), new Date(`${month}-01T00:00:00`).getMonth() + 1, 0).toISOString().slice(0, 10);

  const monthShifts = shifts.filter((s) => (s.date || "").startsWith(month));
  const completed = monthShifts.filter((s) => s.status === "Completed");
  const monthInvoices = invoices.filter((inv) => (inv.issue_date || "").startsWith(month));
  const nonDraft = monthInvoices.filter((i) => i.status !== "Draft");
  const monthPayslips = payslips.filter((p) => p.date_from && p.date_to && p.date_from <= monthEnd && p.date_to >= monthStart);

  const invoicedTotal = nonDraft.reduce((a, i) => a + (Number(i.total) || 0), 0);
  const collectedTotal = nonDraft.filter((i) => i.status === "Paid").reduce((a, i) => a + (Number(i.paid_amount || i.total) || 0), 0);
  const outstandingTotal = nonDraft.filter((i) => ["Sent", "Overdue"].includes(i.status)).reduce((a, i) => a + (Number(i.total) || 0), 0);
  const wagesTotal = monthPayslips.reduce((a, p) => a + (Number(p.gross_pay) || 0), 0);
  const superTotal = monthPayslips.reduce((a, p) => a + (Number(p.super_amount) || 0), 0);
  const netTotal = invoicedTotal - wagesTotal - superTotal;
  const billableShiftValue = completed.reduce((a, s) => a + (Number(s.amount) || 0), 0);

  const hasNote = (s) => notes.some((n) => n.status !== "Draft" && (n.shift_id === s.id || (n.shift_date === s.date && (n.staff_name || "").toLowerCase() === (s.staff_name || "").toLowerCase())));
  const today = new Date().toISOString().slice(0, 10);

  const exceptions = useMemo(() => {
    const list = [];
    const notInvoiced = completed.filter((s) => !s.invoiced);
    if (notInvoiced.length) list.push({ label: "Completed shifts not invoiced", items: notInvoiced.map((s) => `${formatDate(s.date)} · ${s.staff_name} → ${s.participant_name} · ${money(s.amount)}`) });
    const notPaid = completed.filter((s) => !s.payslip_added);
    if (notPaid.length) list.push({ label: "Completed shifts not on a payslip", items: notPaid.map((s) => `${formatDate(s.date)} · ${s.staff_name} → ${s.participant_name}`) });
    const noNote = completed.filter((s) => !hasNote(s));
    if (noNote.length) list.push({ label: "Completed shifts without a submitted shift note", items: noNote.map((s) => `${formatDate(s.date)} · ${s.staff_name} → ${s.participant_name}`) });
    const overdue = nonDraft.filter((i) => ["Sent", "Overdue"].includes(i.status) && i.due_date && i.due_date < today);
    if (overdue.length) list.push({ label: "Invoices past due", items: overdue.map((i) => `${i.invoice_number} · ${i.participant_name} · ${money(i.total)} · due ${formatDate(i.due_date)}`) });
    const badInv = monthInvoices.map((i) => ({ i, issues: validateInvoice(i, invoices, participants).filter((x) => x.level === "error") })).filter((x) => x.issues.length);
    if (badInv.length) list.push({ label: "Invoices with integrity errors", items: badInv.map(({ i, issues }) => `${i.invoice_number} · ${i.participant_name}: ${issues[0].message}`) });
    return list;
  }, [completed, nonDraft, monthInvoices, notes, invoices, participants]);

  const exceptionCount = exceptions.reduce((a, e) => a + e.items.length, 0);
  const currentClose = closes.find((c) => c.month === month && c.status === "Closed");
  const isClosed = !!currentClose;

  const closeMonth = async () => {
    if (isClosed) return;
    if (!window.confirm(`Close ${month}? This saves a locked month-end record with the current figures.`)) return;
    setSaving(true);
    const me = await base44.auth.me();
    await base44.entities.MonthEndClose.create({
      month,
      closed_by: me?.email || "",
      closed_at: new Date().toISOString(),
      invoiced_total: invoicedTotal,
      collected_total: collectedTotal,
      outstanding_total: outstandingTotal,
      wages_total: wagesTotal,
      super_total: superTotal,
      net_total: netTotal,
      exceptions_count: exceptionCount,
      notes: notesText.trim(),
      status: "Closed",
      snapshot: JSON.stringify({ shifts: monthShifts.length, completed: completed.length, invoices: monthInvoices.length, payslips: monthPayslips.length }),
    });
    await logAudit("update", "MonthEndClose", month, month, `Month ${month} closed · invoiced ${money(invoicedTotal)} · wages ${money(wagesTotal)} · exceptions ${exceptionCount}`);
    setNotesText("");
    await load();
    setSaving(false);
  };

  const reopenMonth = async (c) => {
    const reason = window.prompt("Reason for reopening this closed month:");
    if (!reason || !reason.trim()) return;
    await base44.entities.MonthEndClose.update(c.id, { status: "Reopened", notes: `${c.notes ? c.notes + " · " : ""}Reopened: ${reason.trim()}` });
    await logAudit("update", "MonthEndClose", c.id, c.month, `Month reopened: ${reason.trim()}`);
    await load();
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><CalendarCheck size={20} className="text-primary" /></div>
          <div>
            <h2 className="text-2xl font-black tracking-tight">Month-End Close & Reconciliation</h2>
            <p className="text-muted-foreground text-sm">Income, wages and open exceptions for the month</p>
          </div>
        </div>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm" />
      </div>

      {isClosed && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-emerald-800">
          <span className="font-bold flex items-center gap-2"><Lock size={15} /> {month} was closed by {currentClose.closed_by} on {formatDate((currentClose.closed_at || "").slice(0, 10))} with {currentClose.exceptions_count} open exception(s).</span>
          <Button size="sm" variant="outline" onClick={() => reopenMonth(currentClose)} className="rounded-xl text-xs font-bold gap-1"><Unlock size={12} /> Reopen</Button>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Invoiced", value: money(invoicedTotal) },
          { label: "Collected", value: money(collectedTotal) },
          { label: "Outstanding", value: money(outstandingTotal) },
          { label: "Wages + super", value: money(wagesTotal + superTotal) },
          { label: "Net", value: money(netTotal) },
        ].map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-2xl p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
            <p className={`text-lg font-black mt-1 ${s.label === "Net" && netTotal < 0 ? "text-rose-600" : ""}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 space-y-2">
        <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Reconciliation</p>
        <div className="grid sm:grid-cols-3 gap-3 text-sm">
          <div className="bg-secondary/50 rounded-xl p-3">
            <p className="text-[10px] font-bold text-muted-foreground uppercase">Completed shifts</p>
            <p className="font-black">{completed.length} shifts · {money(billableShiftValue)}</p>
          </div>
          <div className="bg-secondary/50 rounded-xl p-3">
            <p className="text-[10px] font-bold text-muted-foreground uppercase">Invoiced in month</p>
            <p className="font-black">{nonDraft.length} invoices · {money(invoicedTotal)}</p>
          </div>
          <div className="bg-secondary/50 rounded-xl p-3">
            <p className="text-[10px] font-bold text-muted-foreground uppercase">Payslips in month</p>
            <p className="font-black">{monthPayslips.length} payslips · {money(wagesTotal)}</p>
          </div>
        </div>
        {Math.abs(billableShiftValue - invoicedTotal) > 0.01 && (
          <p className="text-[11px] font-bold text-amber-700">
            Difference of {money(Math.abs(billableShiftValue - invoicedTotal))} between completed shift value and invoiced total — check exceptions below.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Open exceptions ({exceptionCount})</p>
        {exceptions.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-6 text-center text-sm font-bold text-emerald-600 flex items-center justify-center gap-2">
            <CheckCircle2 size={16} /> Nothing outstanding for {month}.
          </div>
        ) : exceptions.map((e) => (
          <div key={e.label} className="bg-card border border-amber-200 rounded-2xl p-4">
            <p className="text-xs font-black text-amber-800 flex items-center gap-1.5 mb-2"><AlertTriangle size={13} /> {e.label} ({e.items.length})</p>
            <div className="max-h-40 overflow-y-auto space-y-0.5">
              {e.items.map((t, i) => <p key={i} className="text-[11px] text-muted-foreground">{t}</p>)}
            </div>
          </div>
        ))}
      </div>

      {!isClosed && (
        <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Close this month</p>
          <Input value={notesText} onChange={(e) => setNotesText(e.target.value)} placeholder="Month-end notes (optional)" />
          <Button onClick={closeMonth} disabled={saving} className="rounded-xl font-bold gap-2">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />} Close {month}
          </Button>
        </div>
      )}

      {closes.filter((c) => c.status === "Closed").length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Closed months</p>
          {closes.filter((c) => c.status === "Closed").map((c) => (
            <div key={c.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-sm">{c.month}</p>
                <p className="text-[11px] text-muted-foreground">
                  Closed by {c.closed_by} on {formatDate((c.closed_at || "").slice(0, 10))} · invoiced {money(c.invoiced_total)} · wages {money(c.wages_total)} · net {money(c.net_total)} · {c.exceptions_count} exception(s)
                </p>
                {c.notes && <p className="text-[11px] text-muted-foreground italic">{c.notes}</p>}
              </div>
              <Button size="sm" variant="outline" onClick={() => reopenMonth(c)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1"><Unlock size={11} /> Reopen</Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}