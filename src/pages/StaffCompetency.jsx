import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { Award, Plus, Loader2, Save, AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";

const COMPETENCIES = [
  "Induction", "Manual Handling", "Medication Administration", "Positive Behaviour Support",
  "Epilepsy & Seizure Management", "Safe Transport", "Infection Prevention & Control",
  "Fire Safety & Emergency", "First Aid (Practical)", "Child Safe Practice", "Other",
];
const TYPES = ["Induction Record", "Practical Observation", "Competency Assessment", "Refresher", "Supervision Sign-off"];
const OUTCOMES = ["Competent", "Not Yet Competent", "Superseded"];
const inputCls = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1";

const EMPTY = {
  staff_name: "", staff_email: "", competency: "Manual Handling", assessment_type: "Competency Assessment",
  assessed_by: "", assessment_date: "", expiry_date: "", outcome: "Competent", evidence_file_url: "", notes: "",
};

function Field({ label, children }) {
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

export default function StaffCompetency() {
  const [records, setRecords] = useState([]);
  const [staff, setStaff] = useState([]);
  const [engagements, setEngagements] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const load = async () => {
    const [c, s, e, en] = await Promise.all([
      base44.entities.StaffCompetency.list("-assessment_date"),
      base44.entities.StaffMember.list(),
      base44.entities.WorkerEngagement.list(),
      base44.entities.LMSEnrollment.filter({ target_type: "staff" }, "-created_date", 500),
    ]);
    setRecords(c || []); setStaff(s || []); setEngagements(e || []); setEnrollments(en || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
  const set = (f, v) => setEditing((p) => ({ ...p, [f]: v }));

  const save = async () => {
    const d = editing;
    setMsg("");
    if (!d.staff_name || !d.competency) { setMsg("Staff member and competency are required."); return; }
    if (d.outcome === "Competent" && (!d.assessed_by || !d.assessment_date)) {
      setMsg("A Competent outcome needs who assessed it and the assessment date.");
      return;
    }
    setSaving(true);
    const payload = { ...d };
    const id = payload.id;
    delete payload.id; delete payload.created_date; delete payload.updated_date; delete payload.created_by_id;
    if (id) await base44.entities.StaffCompetency.update(id, payload);
    else await base44.entities.StaffCompetency.create(payload);
    await load();
    setSaving(false);
    setEditing(null);
  };

  const stateOf = (r) => {
    if (r.outcome !== "Competent") return { label: r.outcome, color: "bg-secondary text-muted-foreground" };
    if (r.expiry_date && r.expiry_date < today) return { label: "Expired", color: "bg-rose-100 text-rose-700" };
    if (r.expiry_date && r.expiry_date <= soon) return { label: "Due soon", color: "bg-amber-100 text-amber-700" };
    return { label: "Current", color: "bg-emerald-100 text-emerald-700" };
  };

  const expired = records.filter((r) => stateOf(r).label === "Expired");
  const dueSoon = records.filter((r) => stateOf(r).label === "Due soon");

  const perStaff = useMemo(() => staff.map((s) => {
    const name = (s.name || "").toLowerCase().trim();
    const my = records.filter((r) => (r.staff_name || "").toLowerCase().trim() === name);
    const eng = engagements.find((e) => (e.staff_name || "").toLowerCase().trim() === name && e.status === "Active") || engagements.find((e) => (e.staff_name || "").toLowerCase().trim() === name);
    const enr = enrollments.filter((e) => (e.student_name || "").toLowerCase().trim() === name);
    const completed = enr.filter((e) => e.status === "Completed").length;
    const issues = [];
    if (!eng?.induction_completed_date && !my.some((r) => r.competency === "Induction" && r.outcome === "Competent")) issues.push("Induction not recorded");
    if (my.some((r) => stateOf(r).label === "Expired")) issues.push("Competency expired");
    if (enr.some((e) => e.status !== "Completed")) issues.push(`${enr.filter((e) => e.status !== "Completed").length} course(s) incomplete`);
    return { s, eng, my, enr, completed, issues };
  }), [staff, records, engagements, enrollments]);

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><Award size={20} className="text-primary" /></div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Staff Training, Induction & Competency</h2>
          <p className="text-muted-foreground text-sm">Induction records, competency evidence and course completion per worker</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Expired competencies", value: expired.length },
          { label: "Due within 60 days", value: dueSoon.length },
          { label: "Staff with gaps", value: perStaff.filter((p) => p.issues.length > 0).length },
        ].map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-2xl p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
            <p className={`text-2xl font-black mt-1 ${s.value > 0 ? "text-rose-600" : ""}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="competency">
        <TabsList className="rounded-xl">
          <TabsTrigger value="competency" className="rounded-lg">Competency Register</TabsTrigger>
          <TabsTrigger value="workers" className="rounded-lg">Training & Induction</TabsTrigger>
        </TabsList>

        <TabsContent value="competency" className="mt-4 space-y-3">
          <Button size="sm" onClick={() => { setEditing({ ...EMPTY }); setMsg(""); }} className="rounded-xl font-bold text-xs gap-1.5"><Plus size={13} /> Add Competency Record</Button>
          {msg && <p className="text-xs font-bold text-rose-600">{msg}</p>}

          {editing && (
            <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-3">
              <h3 className="font-black text-sm">{editing.id ? "Edit competency record" : "New competency record"}</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <Field label="Staff member">
                  <select className={inputCls} value={editing.staff_name} onChange={(e) => { const s = staff.find((x) => x.name === e.target.value); setEditing((p) => ({ ...p, staff_name: e.target.value, staff_email: s?.email || p.staff_email })); }}>
                    <option value="">Select...</option>
                    {staff.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                  </select>
                </Field>
                <Field label="Competency / training">
                  <select className={inputCls} value={editing.competency} onChange={(e) => set("competency", e.target.value)}>
                    {COMPETENCIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Assessment type">
                  <select className={inputCls} value={editing.assessment_type} onChange={(e) => set("assessment_type", e.target.value)}>
                    {TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Assessed / verified by"><input className={inputCls} value={editing.assessed_by} onChange={(e) => set("assessed_by", e.target.value)} /></Field>
                <Field label="Assessment date"><input type="date" className={inputCls} value={editing.assessment_date} onChange={(e) => set("assessment_date", e.target.value)} /></Field>
                <Field label="Expiry date"><input type="date" className={inputCls} value={editing.expiry_date} onChange={(e) => set("expiry_date", e.target.value)} /></Field>
                <Field label="Outcome">
                  <select className={inputCls} value={editing.outcome} onChange={(e) => set("outcome", e.target.value)}>
                    {OUTCOMES.map((o) => <option key={o}>{o}</option>)}
                  </select>
                </Field>
                <Field label="Evidence file URL"><input className={inputCls} value={editing.evidence_file_url} onChange={(e) => set("evidence_file_url", e.target.value)} /></Field>
              </div>
              <Field label="Notes"><textarea className={`${inputCls} h-16 py-2`} value={editing.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
              <div className="flex gap-2">
                <Button size="sm" onClick={save} disabled={saving} className="rounded-xl font-bold text-xs gap-1.5">
                  {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Record
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(null)} className="rounded-xl font-bold text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {records.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">No competency records yet.</div>
          ) : records.map((r) => {
            const st = stateOf(r);
            return (
              <div key={r.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-sm">{r.staff_name} <span className="text-[11px] font-normal text-muted-foreground">· {r.competency} · {r.assessment_type}</span></p>
                  <p className="text-[11px] text-muted-foreground">
                    {r.assessed_by ? `Assessed by ${r.assessed_by} · ` : ""}{formatDate(r.assessment_date) || "no date"}
                    {r.expiry_date ? ` · expires ${formatDate(r.expiry_date)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {r.evidence_file_url && (
                    <a href={r.evidence_file_url} target="_blank" rel="noopener noreferrer">
                      <Button size="sm" variant="outline" className="rounded-xl text-xs font-bold h-7 px-2 gap-1"><ExternalLink size={11} /> Evidence</Button>
                    </a>
                  )}
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${st.color}`}>{st.label}</span>
                  <Button size="sm" variant="outline" onClick={() => { setEditing({ ...EMPTY, ...r }); setMsg(""); }} className="rounded-xl text-xs font-bold h-7 px-2">Edit</Button>
                </div>
              </div>
            );
          })}
        </TabsContent>

        <TabsContent value="workers" className="mt-4 space-y-2">
          {perStaff.length === 0 && <p className="text-sm text-muted-foreground italic py-8 text-center">No staff members yet.</p>}
          {perStaff.map(({ s, eng, my, enr, completed, issues }) => (
            <div key={s.id} className="bg-card border border-border rounded-xl p-4 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-sm">{s.name} <span className="text-[11px] font-normal text-muted-foreground">· {s.role || "—"}</span></p>
                {issues.length === 0
                  ? <span className="text-[10px] font-black text-emerald-600 flex items-center gap-1"><CheckCircle2 size={11} /> Training & induction current</span>
                  : <span className="text-[10px] font-black text-rose-600 flex items-center gap-1"><AlertTriangle size={11} /> {issues.join(" · ")}</span>}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Induction {formatDate(eng?.induction_completed_date) || "not recorded"}
                {" · "}Courses {completed}/{enr.length} completed
                {" · "}Competency records {my.length}
              </p>
              {enr.filter((e) => e.status !== "Completed").map((e) => (
                <p key={e.id} className="text-[11px] text-amber-700">Incomplete: {e.course_title || e.course_id} ({e.status}, {e.progress_percent || 0}%)</p>
              ))}
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}