import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { FileLock2, Plus, Loader2, Save, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";
import { logAudit } from "@/utils/auditLog";

const TYPES = ["Access", "Correction", "Deletion", "Restriction"];
const CAPACITY = ["Participant", "Nominee", "Guardian", "Person Responsible", "Other"];
const STATUSES = ["Received", "In Progress", "Completed", "Refused"];
const inputCls = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1";

const RETENTION = [
  { record: "Participant records & support plans", period: "7 years after last service (longer for minors until 25 years of age)", note: "Secure disposal after period with approval." },
  { record: "Progress notes & shift notes", period: "7 years after service delivery", note: "Retain with the participant record." },
  { record: "Incidents, complaints & safeguarding", period: "7 years after closure", note: "Do not destroy while an investigation or complaint is open." },
  { record: "Financial records (invoices, payslips, quotes)", period: "7 years (ATO requirement)", note: "Includes claim and payment history." },
  { record: "Staff records & screening evidence", period: "7 years after engagement ends", note: "Retention applies after final pay." },
  { record: "Audit & security logs", period: "7 years", note: "Append-only; retained for accountability." },
  { record: "Policy register & acknowledgements", period: "7 years after superseded", note: "Superseded versions kept with acknowledgements." },
];

const EMPTY = {
  request_type: "Access", requester_name: "", requester_relationship: "Participant", participant_name: "",
  details: "", date_received: new Date().toISOString().slice(0, 10), due_date: "",
  status: "Received", outcome: "", completed_date: "", identity_verified: false, history: [],
};

const addDays = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

function Field({ label, children }) {
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

export default function PrivacyRequests() {
  const [requests, setRequests] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const load = async () => {
    const [r, p] = await Promise.all([
      base44.entities.PrivacyRequest.list("-date_received"),
      base44.entities.Participant.list(),
    ]);
    setRequests(r || []);
    setParticipants(p || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const set = (f, v) => setEditing((p) => ({ ...p, [f]: v }));

  const save = async () => {
    const d = editing;
    setMsg("");
    if (!d.requester_name || !d.date_received) { setMsg("Requester name and date received are required."); return; }
    if (d.status === "Completed" || d.status === "Refused") {
      if (!d.outcome?.trim()) { setMsg("Record the outcome / response before closing the request."); return; }
      if (!d.completed_date) { setMsg("Record the completion date."); return; }
    }
    setSaving(true);
    const me = await base44.auth.me();
    const before = d.id ? requests.find((r) => r.id === d.id) : null;
    const action = before ? (before.status !== d.status ? `Status: ${before.status} → ${d.status}` : "Request updated") : "Request logged";
    const payload = {
      ...d,
      due_date: d.due_date || addDays(d.date_received, 30),
      history: [...(before?.history || []), { at: new Date().toISOString(), by: me?.email || "", action }],
    };
    const id = payload.id;
    delete payload.id; delete payload.created_date; delete payload.updated_date; delete payload.created_by_id;
    if (id) await base44.entities.PrivacyRequest.update(id, payload);
    else await base44.entities.PrivacyRequest.create(payload);
    await logAudit(id ? "update" : "create", "PrivacyRequest", id || "", d.requester_name, `${d.request_type} request · ${payload.status}`);
    await load();
    setSaving(false);
    setEditing(null);
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  const open = requests.filter((r) => !["Completed", "Refused"].includes(r.status));
  const overdue = open.filter((r) => r.due_date && r.due_date < today);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><FileLock2 size={20} className="text-primary" /></div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Privacy & Records Requests</h2>
          <p className="text-muted-foreground text-sm">Access, correction, deletion and restriction requests · 30-day response window</p>
        </div>
      </div>

      {overdue.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm font-bold text-rose-700 flex items-center gap-2">
          <AlertTriangle size={16} /> {overdue.length} request(s) are past their response due date.
        </div>
      )}

      <Tabs defaultValue="requests">
        <TabsList className="rounded-xl">
          <TabsTrigger value="requests" className="rounded-lg">Requests</TabsTrigger>
          <TabsTrigger value="retention" className="rounded-lg">Retention Schedule</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="mt-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">{open.length} open · {requests.length} total</p>
            <Button size="sm" onClick={() => { setEditing({ ...EMPTY }); setMsg(""); }} className="rounded-xl font-bold text-xs gap-1.5"><Plus size={13} /> Log Request</Button>
          </div>
          {msg && <p className="text-xs font-bold text-rose-600">{msg}</p>}

          {editing && (
            <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-3">
              <h3 className="font-black text-sm">{editing.id ? "Edit request" : "New privacy request"}</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <Field label="Request type">
                  <select className={inputCls} value={editing.request_type} onChange={(e) => set("request_type", e.target.value)}>
                    {TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Requester name"><input className={inputCls} value={editing.requester_name} onChange={(e) => set("requester_name", e.target.value)} /></Field>
                <Field label="Requester capacity">
                  <select className={inputCls} value={editing.requester_relationship} onChange={(e) => set("requester_relationship", e.target.value)}>
                    {CAPACITY.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Participant">
                  <select className={inputCls} value={editing.participant_name} onChange={(e) => set("participant_name", e.target.value)}>
                    <option value="">Select...</option>
                    {participants.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                  </select>
                </Field>
                <Field label="Date received"><input type="date" className={inputCls} value={editing.date_received} onChange={(e) => { set("date_received", e.target.value); if (!editing.id) set("due_date", addDays(e.target.value, 30)); }} /></Field>
                <Field label="Response due date"><input type="date" className={inputCls} value={editing.due_date} onChange={(e) => set("due_date", e.target.value)} /></Field>
                <Field label="Status">
                  <select className={inputCls} value={editing.status} onChange={(e) => set("status", e.target.value)}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Completed date"><input type="date" className={inputCls} value={editing.completed_date} onChange={(e) => set("completed_date", e.target.value)} /></Field>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold">
                <input type="checkbox" checked={!!editing.identity_verified} onChange={(e) => set("identity_verified", e.target.checked)} />
                Identity verified before releasing or changing information
              </label>
              <Field label="Request details"><textarea className={`${inputCls} h-16 py-2`} value={editing.details} onChange={(e) => set("details", e.target.value)} /></Field>
              <Field label="Outcome / response"><textarea className={`${inputCls} h-16 py-2`} value={editing.outcome} onChange={(e) => set("outcome", e.target.value)} /></Field>
              <div className="flex gap-2">
                <Button size="sm" onClick={save} disabled={saving} className="rounded-xl font-bold text-xs gap-1.5">
                  {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Request
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(null)} className="rounded-xl font-bold text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {requests.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">No privacy requests logged.</div>
          ) : requests.map((r) => {
            const late = !["Completed", "Refused"].includes(r.status) && r.due_date && r.due_date < today;
            return (
              <div key={r.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-sm">{r.request_type} · {r.requester_name} <span className="text-[11px] font-normal text-muted-foreground">({r.requester_relationship})</span></p>
                  <p className="text-[11px] text-muted-foreground">
                    {r.participant_name ? `${r.participant_name} · ` : ""}received {formatDate(r.date_received)} · due {formatDate(r.due_date) || "—"}
                    {r.identity_verified ? " · identity verified" : " · identity not verified"}
                  </p>
                  {r.outcome && <p className="text-[11px] text-muted-foreground">Outcome: {r.outcome}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {late && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 flex items-center gap-1"><AlertTriangle size={10} /> Overdue</span>}
                  {r.status === "Completed" && <CheckCircle2 size={13} className="text-emerald-600" />}
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${r.status === "Completed" ? "bg-emerald-100 text-emerald-700" : r.status === "Refused" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>{r.status}</span>
                  <Button size="sm" variant="outline" onClick={() => { setEditing({ ...EMPTY, ...r }); setMsg(""); }} className="rounded-xl text-xs font-bold h-7 px-2">Edit</Button>
                </div>
              </div>
            );
          })}
        </TabsContent>

        <TabsContent value="retention" className="mt-4 space-y-3">
          <p className="text-xs text-muted-foreground">
            Retention reference for the records held in this app. Nothing is destroyed automatically — destruction of any record set requires an approved, logged decision.
          </p>
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-secondary text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                <tr><th className="px-4 py-3">Record type</th><th className="px-4 py-3">Retention period</th><th className="px-4 py-3">Note</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {RETENTION.map((r) => (
                  <tr key={r.record}>
                    <td className="px-4 py-3 font-bold">{r.record}</td>
                    <td className="px-4 py-3">{r.period}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}