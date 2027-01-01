import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Printer, Trash2, FileText, Pencil, Mail } from "lucide-react";
import { ndisItemFor } from "@/utils/ndisItems";
import NDISItemSelect from "@/components/NDISItemSelect";
import EmailMergeDialog, { buildInvoiceMergeData } from "@/components/EmailMergeDialog";
import { generateInvoiceHTML } from "@/utils/generateDocumentHTML";
import { getEntityForDate } from "@/utils/businessEntity";
import { formatDate } from "@/lib/utils";
import { LOGO_URL } from "@/utils/brandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { invoiceRecipientEmail } from "@/utils/invoiceRecipient";
import { validateInvoice } from "@/utils/invoiceIntegrity";

const statusColor = {
  Draft: "bg-slate-100 text-slate-700",
  Sent: "bg-blue-100 text-blue-700",
  Paid: "bg-emerald-100 text-emerald-700",
  Overdue: "bg-rose-100 text-rose-700",
};

function generateInvoiceNumber() {
  return "INV-" + String(1000 + Math.floor(Math.random() * 9000));
}

const EMPTY_LINE = { date: new Date().toISOString().split("T")[0], description: "", support_item_code: "", hours: 2, rate: 70.23, amount: 140.46 };

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [config, setConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [form, setForm] = useState({
    invoice_number: generateInvoiceNumber(),
    participant_name: "",
    participant_ndis_number: "",
    plan_manager_name: "",
    plan_manager_email: "",
    issue_date: new Date().toISOString().split("T")[0],
    due_date: "",
    status: "Draft",
    notes: "",
    line_items: [{ ...EMPTY_LINE }],
  });

  const load = async () => {
    const [inv, parts, me] = await Promise.all([
      base44.entities.Invoice.list("-created_date"),
      base44.entities.Participant.list(),
      base44.auth.me(),
    ]);
    setInvoices(inv);
    setParticipants(parts);
    setConfig(me?.businessConfig || {});
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const updateLine = (i, field, value) => {
    setForm((prev) => {
      const items = prev.line_items.map((line, idx) => {
        if (idx !== i) return line;
        const updated = { ...line, [field]: value };
        if (field === "support_item_code") {
          const found = ndisItemFor(value, updated.date || prev.issue_date);
          if (found) { updated.description = found.name; updated.rate = found.rate; updated.amount = parseFloat(((updated.hours || 0) * found.rate).toFixed(2)); }
        }
        if (field === "date" && updated.support_item_code) {
          const found = ndisItemFor(updated.support_item_code, value);
          if (found) { updated.rate = found.rate; updated.amount = parseFloat(((updated.hours || 0) * found.rate).toFixed(2)); }
        }
        if (field === "hours" || field === "rate") {
          updated.amount = parseFloat(((updated.hours || 0) * (updated.rate || 0)).toFixed(2));
        }
        return updated;
      });
      const next = { ...prev, line_items: items };
      // Recipient follows the shift dates: 21/12/2026 onward → Leapin, earlier → PlanHero
      if (field === "date") next.plan_manager_email = invoiceRecipientEmail(items.map(l => l.date), prev.plan_manager_email);
      return next;
    });
  };

  const addLine = () => {
    setForm((prev) => ({
      ...prev,
      line_items: [...prev.line_items, { ...EMPTY_LINE }],
    }));
  };

  const removeLine = (i) => {
    setForm((prev) => ({ ...prev, line_items: prev.line_items.filter((_, idx) => idx !== i) }));
  };

  const subtotal = form.line_items.reduce((a, l) => a + (l.amount || 0), 0);
  const gst = 0; // NDIS supports are GST-free
  const total = subtotal + gst;

  const EMPTY_FORM = { invoice_number: generateInvoiceNumber(), participant_name: "", participant_ndis_number: "", plan_manager_name: "", plan_manager_email: "", issue_date: new Date().toISOString().split("T")[0], due_date: "", status: "Draft", notes: "", line_items: [{ ...EMPTY_LINE }] };

  const openEdit = (inv) => {
    setEditingId(inv.id);
    setForm({ invoice_number: inv.invoice_number, participant_name: inv.participant_name, participant_ndis_number: inv.participant_ndis_number || "", plan_manager_name: inv.plan_manager_name || "", plan_manager_email: inv.plan_manager_email || "", issue_date: inv.issue_date, due_date: inv.due_date || "", status: inv.status, notes: inv.notes || "", line_items: inv.line_items || [] });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this invoice?")) return;
    await base44.entities.Invoice.delete(id);
    load();
  };

  const handleSave = async (status = "Draft") => {
    if (status !== "Draft") {
      const issues = validateInvoice({ ...form, id: editingId, status, total }, invoices, participants)
        .filter((i) => i.level === "error");
      if (issues.length > 0) {
        window.alert(`This invoice can't be sent yet:\n\n• ${issues.map((i) => i.message).join("\n• ")}`);
        return;
      }
    }
    if (editingId) {
      await base44.entities.Invoice.update(editingId, { ...form, status, subtotal, gst, total });
    } else {
      await base44.entities.Invoice.create({ ...form, status, subtotal, gst, total });
    }
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    load();
  };

  const updateStatus = async (id, status) => {
    await base44.entities.Invoice.update(id, { status });
    load();
  };

  if (preview) {
    return <InvoicePrint invoice={preview} config={config} onBack={() => setPreview(null)} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black tracking-tight">Invoices & Claims</h2>
          <p className="text-muted-foreground text-sm">NDIS Pricing Arrangements 2025-26 · GST-free supports</p>
        </div>
        <Button onClick={() => setShowForm(true)} className="rounded-xl font-bold gap-2">
          <Plus size={18} /> New Invoice
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Invoices", value: invoices.length },
          { label: "Paid", value: invoices.filter((i) => i.status === "Paid").length },
          { label: "Pending", value: invoices.filter((i) => i.status === "Sent").length },
          { label: "Total Billed", value: "$" + invoices.reduce((a, i) => a + (i.total || 0), 0).toLocaleString() },
        ].map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-2xl p-5">
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{s.label}</p>
            <p className="text-2xl font-black text-foreground mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>
      ) : invoices.length === 0 ? (
        <div className="bg-card border border-border rounded-3xl p-12 text-center">
          <FileText size={48} className="text-muted-foreground/30 mx-auto mb-4" />
          <h3 className="text-xl font-black">No Invoices Yet</h3>
          <p className="text-muted-foreground text-sm mt-1">Create your first invoice to get started.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-3xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-secondary text-[10px] font-black text-muted-foreground uppercase tracking-widest">
              <tr>
                <th className="px-6 py-4">Invoice #</th>
                <th className="px-6 py-4">Participant</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Total</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-secondary/50 transition-all">
                  <td className="px-6 py-4 font-bold text-foreground">{inv.invoice_number}</td>
                  <td className="px-6 py-4 text-foreground">{inv.participant_name}</td>
                  <td className="px-6 py-4 text-muted-foreground">{formatDate(inv.issue_date)}</td>
                  <td className="px-6 py-4 font-black text-foreground">${(inv.total || 0).toLocaleString()}</td>
                  <td className="px-6 py-4">
                    <Select value={inv.status} onValueChange={(v) => updateStatus(inv.id, v)}>
                      <SelectTrigger className={`h-7 text-[10px] font-black w-28 rounded-full border-0 ${statusColor[inv.status]}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["Draft", "Sent", "Paid", "Overdue"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setPreview(inv)} className="rounded-lg gap-1"><Printer size={14} /> Print</Button>
                      <Button variant="ghost" size="sm" onClick={() => openEdit(inv)} className="rounded-lg gap-1"><Pencil size={14} /> Edit</Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(inv.id)} className="rounded-lg gap-1 text-destructive hover:text-destructive"><Trash2 size={14} /> Delete</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Invoice Dialog */}
      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) setEditingId(null); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingId ? "Edit Invoice" : "New Invoice"}</DialogTitle></DialogHeader>
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <Label>Invoice #</Label>
                <Input value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} />
              </div>
              <div>
                <Label>Participant</Label>
                <Select value={form.participant_name} onValueChange={(v) => {
                  const p = participants.find(x => x.name === v);
                  setForm({ ...form, participant_name: v, participant_ndis_number: p?.ndis_number || form.participant_ndis_number });
                }}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    {participants.map((p) => <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>NDIS Number</Label>
                <Input value={form.participant_ndis_number} onChange={(e) => setForm({ ...form, participant_ndis_number: e.target.value })} placeholder="e.g. 430117666" />
              </div>
              <div>
                <Label>Issue Date</Label>
                <Input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} />
              </div>
              <div>
                <Label>Plan Manager Name</Label>
                <Input value={form.plan_manager_name} onChange={(e) => setForm({ ...form, plan_manager_name: e.target.value })} placeholder="e.g. Plan Hero Plan Management" />
              </div>
              <div>
                <Label>Plan Manager Email</Label>
                <Input value={form.plan_manager_email} onChange={(e) => setForm({ ...form, plan_manager_email: e.target.value })} placeholder="invoices@planmanagement.com.au" />
              </div>
            </div>

            {/* Line Items */}
            <div>
              <div className="flex justify-between items-center mb-3">
                <Label className="text-sm font-bold">Support Line Items</Label>
                <Button variant="outline" size="sm" onClick={addLine} className="rounded-lg gap-1"><Plus size={13} /> Add Line</Button>
              </div>
              <div className="space-y-3">
                {form.line_items.map((line, i) => (
                  <div key={i} className="p-4 bg-secondary rounded-2xl space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <Label className="text-[10px]">Date of Service</Label>
                        <Input type="date" value={line.date || ""} onChange={(e) => updateLine(i, "date", e.target.value)} className="h-9 text-sm" />
                      </div>
                      <div>
                        <Label className="text-[10px]">NDIS Support Item</Label>
                        <NDISItemSelect
                          value={line.support_item_code}
                          date={line.date || form.issue_date}
                          onSelect={(n) => updateLine(i, "support_item_code", n.code)}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Label className="text-[10px]">Description</Label>
                        <Input value={line.description} onChange={(e) => updateLine(i, "description", e.target.value)} className="h-9 text-sm" />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 items-end">
                      <div>
                        <Label className="text-[10px]">Qty / Hours</Label>
                        <Input type="number" step="0.25" value={line.hours} onChange={(e) => updateLine(i, "hours", parseFloat(e.target.value))} className="h-9 text-sm" />
                      </div>
                      <div>
                        <Label className="text-[10px]">Unit Price ($/hr)</Label>
                        <Input type="number" value={line.rate} onChange={(e) => updateLine(i, "rate", parseFloat(e.target.value))} className="h-9 text-sm" />
                      </div>
                      <div className="flex items-end gap-2">
                        <div className="flex-1">
                          <Label className="text-[10px]">Line Total</Label>
                          <p className="font-black text-foreground h-9 flex items-center">${(line.amount || 0).toFixed(2)}</p>
                        </div>
                        {form.line_items.length > 1 && (
                          <button onClick={() => removeLine(i)} className="text-muted-foreground hover:text-destructive pb-2"><Trash2 size={15} /></button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="bg-secondary rounded-2xl p-5 space-y-2">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Subtotal</span><span className="font-bold">${subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">GST</span><span className="font-bold text-emerald-600">$0.00 (GST-free)</span></div>
              <div className="flex justify-between text-lg border-t border-border pt-2 mt-2"><span className="font-black">Total</span><span className="font-black text-primary">${total.toFixed(2)}</span></div>
            </div>

            <div>
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Payment terms, reference numbers..." className="h-16" />
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => handleSave("Draft")} className="flex-1 rounded-xl font-bold">Save as Draft</Button>
              <Button onClick={() => handleSave("Sent")} disabled={!form.participant_name} className="flex-1 rounded-xl font-bold">Create & Send</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InvoicePrint({ invoice, config, onBack }) {
  const [showEmail, setShowEmail] = useState(false);

  // Format date as DD/MM/YY
  const fmtDate = (d) => {
    if (!d) return "";
    const parts = d.split("-");
    if (parts.length !== 3) return d;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  const entity = getEntityForDate(invoice.issue_date, config);
  const mergeData = buildInvoiceMergeData(invoice, config);
  const attachmentHtml = generateInvoiceHTML(invoice, config);

  return (
    <div className="space-y-4">
      <style>{`
        @media print {
          @page { size: A4; margin: 15mm; }
          body * { visibility: hidden; }
          #inv-print, #inv-print * { visibility: visible; }
          #inv-print { position: absolute; left: 0; top: 0; width: 100%; }
          #inv-print * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="flex justify-between items-center no-print">
        <button onClick={onBack} className="text-primary font-bold text-sm hover:underline">← Back to Invoices</button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowEmail(true)} className="rounded-xl gap-2">
            <Mail size={16} /> Email Invoice
          </Button>
          <Button variant="outline" onClick={() => window.print()} className="rounded-xl gap-2">
            <Printer size={16} /> Print / PDF
          </Button>
        </div>
      </div>

      <div id="inv-print" className="bg-white p-10 max-w-3xl mx-auto text-sm text-slate-800" style={{ fontFamily: 'Arial, sans-serif' }}>
        {/* Header: provider left, invoice # right */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <img src={LOGO_URL} style={{ width: 160, marginBottom: 8 }} alt="SZ-JIE logo" />
            <p className="text-xl font-black" style={{ color: '#c0392b' }}>{entity.name}</p>
            <div className="mt-2 space-y-0.5 text-sm text-slate-700">
              {entity.abn && <p>ABN: {entity.abn}</p>}
              {entity.address && <p>{entity.address}</p>}
              {entity.email && <p className="text-blue-600 underline">{entity.email}</p>}
              {entity.phone && <p>{entity.phone}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="text-base font-bold"><span className="font-black">INVOICE #</span> {invoice.invoice_number}</p>
            <p className="text-base mt-1"><span className="font-bold">Date:</span> {fmtDate(invoice.issue_date)}</p>
          </div>
        </div>

        {/* To: Plan Manager */}
        <div className="mb-6">
          <p className="font-black mb-1">To:</p>
          <p>{invoice.plan_manager_name || '—'}</p>
          {invoice.plan_manager_email && <p className="text-blue-600 underline">{invoice.plan_manager_email}</p>}
        </div>

        {/* Customer / NDIS */}
        <div className="mb-6">
          <p><span className="font-bold">Customer:</span> {invoice.participant_name}</p>
          {invoice.participant_ndis_number && <p><span className="font-bold">NDIS:</span> {invoice.participant_ndis_number}</p>}
        </div>

        {/* Line items table */}
        <table className="w-full text-left text-sm mb-6" style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#c0392b', color: 'white' }}>
              <th className="px-3 py-2 font-bold">Date</th>
              <th className="px-3 py-2 font-bold">Item Number</th>
              <th className="px-3 py-2 font-bold">Description</th>
              <th className="px-3 py-2 font-bold text-right">Unit price</th>
              <th className="px-3 py-2 font-bold text-center">Qty</th>
              <th className="px-3 py-2 font-bold text-right">Line total</th>
            </tr>
          </thead>
          <tbody>
            {(invoice.line_items || []).map((line, i) => (
              <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td className="px-3 py-2 whitespace-nowrap">{fmtDate(line.date)}</td>
                <td className="px-3 py-2 whitespace-nowrap font-mono text-xs">{line.support_item_code || '—'}</td>
                <td className="px-3 py-2">{line.description}</td>
                <td className="px-3 py-2 text-right">${(line.rate || 0).toFixed(2)}</td>
                <td className="px-3 py-2 text-center">{line.hours}</td>
                <td className="px-3 py-2 text-right font-bold">${(line.amount || 0).toFixed(2)}</td>
              </tr>
            ))}
            {/* Empty filler rows like the PDF */}
            {Array.from({ length: Math.max(0, 6 - (invoice.line_items || []).length) }).map((_, i) => (
              <tr key={`empty-${i}`} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td className="px-3 py-3" colSpan={6}>&nbsp;</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ backgroundColor: '#fdf2f2' }}>
              <td colSpan={4} />
              <td className="px-3 py-2 font-black text-right" style={{ color: '#c0392b' }}>Subtotal</td>
              <td className="px-3 py-2 text-right font-bold">${(invoice.subtotal || 0).toFixed(2)}</td>
            </tr>
            <tr>
              <td colSpan={4} />
              <td className="px-3 py-2 font-black text-right" style={{ color: '#c0392b' }}>GST</td>
              <td className="px-3 py-2 text-right">0.00</td>
            </tr>
            <tr style={{ backgroundColor: '#fdf2f2' }}>
              <td colSpan={4} />
              <td className="px-3 py-2 font-black text-right" style={{ color: '#c0392b' }}>Total</td>
              <td className="px-3 py-2 text-right font-black">${(invoice.total || 0).toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>

        {/* Payment details */}
        <div className="text-sm text-slate-700 mt-4">
          <p className="font-bold mb-1">Please make payment to:</p>
          <p>{entity.bankName}</p>
          {entity.accountName && <p>Account Name {entity.accountName}</p>}
          {entity.bsb && <p>BSB : {entity.bsb}</p>}
          {entity.accountNumber && <p>Account :{entity.accountNumber}</p>}
        </div>

        {invoice.notes && (
          <div className="mt-6 text-xs text-slate-500">
            <p className="font-bold">Notes:</p>
            <p>{invoice.notes}</p>
          </div>
        )}
      </div>

      <EmailMergeDialog
        open={showEmail}
        onClose={() => setShowEmail(false)}
        type="invoice"
        mergeData={mergeData}
        defaultRecipient={invoice.plan_manager_email || ""}
        defaultSubject={`NDIS Invoice Claim — ${invoice.invoice_number}`}
        attachmentHtml={attachmentHtml}
        attachmentFilename={`Invoice_${invoice.invoice_number}.pdf`}
      />
    </div>
  );
}