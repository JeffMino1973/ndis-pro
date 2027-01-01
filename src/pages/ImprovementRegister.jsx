import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Lightbulb, Plus, Loader2, Save, AlertTriangle, CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";
import { logAudit } from "@/utils/auditLog";

const SOURCES = ["Complaint", "Incident", "Feedback", "Audit", "Restrictive Practice Review", "Staff Suggestion", "Participant Feedback", "Other"];
const STATUSES = ["Identified", "In Progress", "Implemented", "Verified", "Not Proceeding"];
const inputCls = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1";

const EMPTY = {
  title: "", source: "Complaint", source_reference: "", description: "", root_cause: "",
  action_required: "", owner: "", due_date: "", status: "Identified",
  verification_notes: "", verified_by: "", verified_date: "", history: [],
};

function Field({ label, children }) {
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

const STATUS_COLORS = {
  Identified: "bg-blue-100 text-blue-700",
  "In Progress": "bg-amber-100 text-amber-700",
  Implemented: "bg-purple-100 text-purple-700",
  Verified: "bg-emerald-100 text-emerald-700",
  "Not Proceeding": "bg-secondary text-muted-foreground",
};

export default function ImprovementRegister() {
  const [actions, setActions] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const load = async () => {
    const [a, c, i] = await Promise.all([
      base44.entities.ContinuousImprovement.list("-created_date"),
      base44.entities.Complaint.list("-date_received"),
      base44.entities.Incident.list("-created_date"),
    ]);
    setActions(a || []); setComplaints(c || []); setIncidents(i || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const set = (f, v) => setEditing((p) => ({ ...p, [f]: v }));

  const save = async () => {
    const d = editing;
    setMsg("");
    if (!d.title?.trim()) { setMsg("Give the improvement action a title."); return; }
    if (!d.action_required?.trim()) { setMsg("Describe the action required."); return; }
    if (d.status === "Verified") {
      if (!d.verification_notes?.trim() || !d.verified_by?.trim() || !d.verified_date) {
        setMsg("To mark an action Verified, record who verified it, the date and what showed the change worked.");
        return;
      }
    }
    setSaving(true);
    const me = await base44.auth.me();
    const before = d.id ? actions.find((a) => a.id === d.id) : null;
    const action = before
      ? (before.status !== d.status ? `Status: ${before.status} → ${d.status}` : "Action updated")
      : "Improvement action created";
    const payload = { ...d, history: [...(before?.history || []), { at: new Date().toISOString(), by: me?.email || "", action }] };
    const id = payload.id;
    delete payload.id; delete payload.created_date; delete payload.updated_date; delete payload.created_by_id;
    if (id) await base44.entities.ContinuousImprovement.update(id, payload);
    else await base44.entities.ContinuousImprovement.create(payload);
    await logAudit(id ? "update" : "create", "ContinuousImprovement", id || "", d.title, `${d.source} · ${payload.status}`);
    await load();
    setSaving(false);
    setEditing(null);
  };

  const fromComplaint = (c) => {
    setEditing({
      ...EMPTY,
      source: "Complaint",
      source_reference: `${c.participant_name || ""} · received ${c.date_received || ""}${c.complaint_type ? ` · ${c.complaint_type}` : ""}`,
      title: `Learn from complaint: ${c.complaint_type || "complaint"}`,
      description: c.description || "",
      root_cause: c.resolution ? `Resolution recorded: ${c.resolution}` : "",
    });
    setMsg("");
  };

  const fromIncident = (i) => {
    setEditing({
      ...EMPTY,
      source: "Incident",
      source_reference: `${i.participant_name || ""} · ${i.incident_date || ""} · ${i.incident_type || ""}`,
      title: `Learn from incident: ${i.incident_type || "incident"}`,
      description: i.description || "",
      root_cause: i.investigation_findings || "",
      action_required: i.corrective_actions || "",
    });
    setMsg("");
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  const open = actions.filter((a) => !["Verified", "Not Proceeding"].includes(a.status));
  const overdue = open.filter((a) => a.due_date && a.due_date < today);
  const verifiedThisYear = actions.filter((a) => a.status === "Verified" && (a.verified_date || "").startsWith(today.slice(0, 4)));

  const linkedRefs = new Set(actions.map((a) => (a.source_reference || "").toLowerCase()));
  const resolvedComplaints = complaints.filter((c) => c.status === "Resolved" && !linkedRefs.has(`${(c.participant_name || "").toLowerCase()} · received ${c.date_received || ""}${c.complaint_type ? ` · ${c.complaint_type.toLowerCase()}` : ""}`));
  const closedIncidents = incidents.filter((i) => i.status === "Resolved" && !linkedRefs.has(`${(i.participant_name || "").toLowerCase()} · ${i.incident_date || ""} · ${(i.incident_type || "").toLowerCase()}`));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><Lightbulb size={20} className="text-primary" /></div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Continuous Improvement</h2>
          <p className="text-muted-foreground text-sm">Improvement actions from complaints, incidents, feedback and audits — with verification</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Open actions", value: open.length },
          { label: "Overdue", value: overdue.length },
          { label: "Verified this year", value: verifiedThisYear.length },
        ].map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-2xl p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
            <p className={`text-2xl font-black mt-1 ${s.label === "Overdue" && s.value > 0 ? "text-rose-600" : ""}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="actions">
        <TabsList className="rounded-xl">
          <TabsTrigger value="actions" className="rounded-lg">Improvement Actions</TabsTrigger>
          <TabsTrigger value="learning" className="rounded-lg">Complaints-to-Learning</TabsTrigger>
        </TabsList>

        <TabsContent value="actions" className="mt-4 space-y-3">
          <Button size="sm" onClick={() => { setEditing({ ...EMPTY }); setMsg(""); }} className="rounded-xl font-bold text-xs gap-1.5"><Plus size={13} /> New Improvement Action</Button>
          {msg && <p className="text-xs font-bold text-rose-600">{msg}</p>}

          {editing && (
            <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-3">
              <h3 className="font-black text-sm">{editing.id ? "Edit improvement action" : "New improvement action"}</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <Field label="Title"><input className={inputCls} value={editing.title} onChange={(e) => set("title", e.target.value)} /></Field>
                <Field label="Source">
                  <select className={inputCls} value={editing.source} onChange={(e) => set("source", e.target.value)}>
                    {SOURCES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Source reference"><input className={inputCls} value={editing.source_reference} onChange={(e) => set("source_reference", e.target.value)} /></Field>
                <Field label="Owner"><input className={inputCls} value={editing.owner} onChange={(e) => set("owner", e.target.value)} /></Field>
                <Field label="Due date"><input type="date" className={inputCls} value={editing.due_date} onChange={(e) => set("due_date", e.target.value)} /></Field>
                <Field label="Status">
                  <select className={inputCls} value={editing.status} onChange={(e) => set("status", e.target.value)}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="What happened / issue"><textarea className={`${inputCls} h-16 py-2`} value={editing.description} onChange={(e) => set("description", e.target.value)} /></Field>
              <Field label="Root cause analysis"><textarea className={`${inputCls} h-16 py-2`} value={editing.root_cause} onChange={(e) => set("root_cause", e.target.value)} /></Field>
              <Field label="Action required"><textarea className={`${inputCls} h-16 py-2`} value={editing.action_required} onChange={(e) => set("action_required", e.target.value)} /></Field>
              {editing.status === "Verified" && (
                <div className="grid sm:grid-cols-2 gap-3 border-t border-border pt-3">
                  <Field label="Verified by"><input className={inputCls} value={editing.verified_by} onChange={(e) => set("verified_by", e.target.value)} /></Field>
                  <Field label="Verified date"><input type="date" className={inputCls} value={editing.verified_date} onChange={(e) => set("verified_date", e.target.value)} /></Field>
                  <div className="sm:col-span-2">
                    <Field label="Verification notes — what showed the change worked?"><textarea className={`${inputCls} h-16 py-2`} value={editing.verification_notes} onChange={(e) => set("verification_notes", e.target.value)} /></Field>
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <Button size="sm" onClick={save} disabled={saving} className="rounded-xl font-bold text-xs gap-1.5">
                  {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Action
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(null)} className="rounded-xl font-bold text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {actions.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">No improvement actions recorded yet.</div>
          ) : actions.map((a) => {
            const late = open.includes(a) && a.due_date && a.due_date < today;
            return (
              <div key={a.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-sm">{a.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {a.source}{a.source_reference ? ` · ${a.source_reference}` : ""}
                    {a.owner ? ` · owner ${a.owner}` : ""}
                    {a.due_date ? ` · due ${formatDate(a.due_date)}` : ""}
                  </p>
                  {a.action_required && <p className="text-[11px] text-muted-foreground">Action: {a.action_required}</p>}
                  {a.verified_by && <p className="text-[11px] text-emerald-700">Verified by {a.verified_by} {formatDate(a.verified_date) || ""}: {a.verification_notes}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {late && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 flex items-center gap-1"><AlertTriangle size={10} /> Overdue</span>}
                  {a.status === "Verified" && <CheckCircle2 size={13} className="text-emerald-600" />}
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${STATUS_COLORS[a.status] || ""}`}>{a.status}</span>
                  <Button size="sm" variant="outline" onClick={() => { setEditing({ ...EMPTY, ...a }); setMsg(""); }} className="rounded-xl text-xs font-bold h-7 px-2">Edit</Button>
                </div>
              </div>
            );
          })}
        </TabsContent>

        <TabsContent value="learning" className="mt-4 space-y-3">
          <p className="text-xs text-muted-foreground">
            Resolved complaints and incidents that don't yet have a linked improvement action. Open one to create the action pre-filled from that record.
          </p>
          {resolvedComplaints.length === 0 && closedIncidents.length === 0 && (
            <div className="bg-card border border-border rounded-2xl p-8 text-center text-sm font-bold text-emerald-600 flex items-center justify-center gap-2">
              <CheckCircle2 size={16} /> Every resolved complaint and incident has a learning action.
            </div>
          )}
          {resolvedComplaints.map((c) => (
            <div key={c.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-sm">Complaint · {c.complaint_type} · {c.participant_name}</p>
                <p className="text-[11px] text-muted-foreground">Resolved {formatDate(c.resolved_date) || "—"} · {c.description}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => fromComplaint(c)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1"><ArrowRight size={11} /> Create action</Button>
            </div>
          ))}
          {closedIncidents.map((i) => (
            <div key={i.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-sm">Incident · {i.incident_type} · {i.participant_name || "—"}</p>
                <p className="text-[11px] text-muted-foreground">Resolved {formatDate(i.incident_date) || "—"} · {i.description}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => fromIncident(i)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1"><ArrowRight size={11} /> Create action</Button>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}