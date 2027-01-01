import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { ShieldCheck, Plus, Loader2, Save, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";
import { checkWorkerEligibility } from "@/utils/workerEligibility";

const CHECK_TYPES = ["NDIS Worker Screening Check", "Working With Children Check", "Police Check", "First Aid", "Qualification", "Driver Licence", "Right to Work"];
const CHECK_STATUS = ["Cleared", "Pending", "Expired", "Not Verified", "Excluded"];
const ENG_TYPES = ["Casual", "Part-time", "Full-time", "Contractor"];
const ENG_STATUS = ["Active", "Suspended", "Ended"];
const inputCls = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1";

const EMPTY_CHECK = { staff_name: "", staff_email: "", check_type: "NDIS Worker Screening Check", reference_number: "", status: "Pending", issue_date: "", expiry_date: "", verified_by: "", verified_date: "", evidence_file_url: "", notes: "" };
const EMPTY_ENG = { staff_name: "", staff_email: "", engagement_type: "Casual", role_title: "", start_date: "", end_date: "", status: "Active", agreement_signed_date: "", induction_completed_date: "", induction_by: "", code_of_conduct_signed_date: "", supervision_frequency: "", probation_end: "", notes: "" };

function Field({ label, children }) {
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

export default function WorkerScreening() {
  const [checks, setChecks] = useState([]);
  const [engs, setEngs] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingCheck, setEditingCheck] = useState(null);
  const [editingEng, setEditingEng] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const load = async () => {
    const [c, e, s] = await Promise.all([
      base44.entities.WorkerScreening.list("-created_date"),
      base44.entities.WorkerEngagement.list("-created_date"),
      base44.entities.StaffMember.list(),
    ]);
    setChecks(c || []);
    setEngs(e || []);
    setStaff(s || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);

  const saveCheck = async () => {
    if (!editingCheck.staff_name || !editingCheck.check_type) { setMsg("Staff member and check type are required."); return; }
    setSaving(true);
    const d = { ...editingCheck };
    const id = d.id; delete d.id; delete d.created_date; delete d.updated_date; delete d.created_by_id;
    if (id) await base44.entities.WorkerScreening.update(id, d);
    else await base44.entities.WorkerScreening.create(d);
    await load(); setEditingCheck(null); setSaving(false); setMsg("");
  };

  const saveEng = async () => {
    if (!editingEng.staff_name || !editingEng.engagement_type) { setMsg("Staff member and engagement type are required."); return; }
    setSaving(true);
    const d = { ...editingEng };
    const id = d.id; delete d.id; delete d.created_date; delete d.updated_date; delete d.created_by_id;
    if (id) await base44.entities.WorkerEngagement.update(id, d);
    else await base44.entities.WorkerEngagement.create(d);
    await load(); setEditingEng(null); setSaving(false); setMsg("");
  };

  const pickStaff = (setter, form, name) => {
    const s = staff.find((x) => x.name === name);
    setter({ ...form, staff_name: name, staff_email: s?.email || form.staff_email || "" });
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  const roster = staff.map((s) => ({ ...s, ...checkWorkerEligibility(s.name, today, checks, engs) }));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><ShieldCheck size={20} className="text-primary" /></div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Worker Screening & Engagement</h2>
          <p className="text-muted-foreground text-sm">Clearances, engagement records and safe-allocation eligibility</p>
        </div>
      </div>

      <Tabs defaultValue="eligibility">
        <TabsList className="rounded-xl">
          <TabsTrigger value="eligibility" className="rounded-lg">Eligibility</TabsTrigger>
          <TabsTrigger value="checks" className="rounded-lg">Screening Checks</TabsTrigger>
          <TabsTrigger value="engagements" className="rounded-lg">Engagements</TabsTrigger>
        </TabsList>

        {/* ELIGIBILITY SUMMARY */}
        <TabsContent value="eligibility" className="mt-4 space-y-2">
          {roster.length === 0 && <p className="text-sm text-muted-foreground italic py-8 text-center">No staff members yet.</p>}
          {roster.map((s) => (
            <div key={s.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-sm">{s.name} <span className="text-[11px] font-normal text-muted-foreground">· {s.role || "—"}</span></p>
                {s.eligible
                  ? <p className="text-[11px] text-emerald-600 font-bold flex items-center gap-1"><CheckCircle2 size={11} /> Cleared for allocation</p>
                  : <p className="text-[11px] text-rose-600 font-bold flex items-center gap-1"><XCircle size={11} /> Not cleared: {s.blockers.join("; ")}</p>}
              </div>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${s.eligible ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                {s.eligible ? "Eligible" : "Blocked"}
              </span>
            </div>
          ))}
        </TabsContent>

        {/* SCREENING CHECKS */}
        <TabsContent value="checks" className="mt-4 space-y-3">
          <Button size="sm" onClick={() => { setEditingCheck({ ...EMPTY_CHECK }); setMsg(""); }} className="rounded-xl font-bold text-xs gap-2"><Plus size={13} /> Add Screening Check</Button>
          {msg && <p className="text-xs font-bold text-rose-600">{msg}</p>}

          {editingCheck && (
            <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-3">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <Field label="Staff member">
                  <select className={inputCls} value={editingCheck.staff_name} onChange={(e) => pickStaff(setEditingCheck, editingCheck, e.target.value)}>
                    <option value="">Select...</option>
                    {staff.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                  </select>
                </Field>
                <Field label="Check type">
                  <select className={inputCls} value={editingCheck.check_type} onChange={(e) => setEditingCheck({ ...editingCheck, check_type: e.target.value })}>
                    {CHECK_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Status">
                  <select className={inputCls} value={editingCheck.status} onChange={(e) => setEditingCheck({ ...editingCheck, status: e.target.value })}>
                    {CHECK_STATUS.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Reference / clearance number"><input className={inputCls} value={editingCheck.reference_number} onChange={(e) => setEditingCheck({ ...editingCheck, reference_number: e.target.value })} /></Field>
                <Field label="Issue date"><input type="date" className={inputCls} value={editingCheck.issue_date} onChange={(e) => setEditingCheck({ ...editingCheck, issue_date: e.target.value })} /></Field>
                <Field label="Expiry date"><input type="date" className={inputCls} value={editingCheck.expiry_date} onChange={(e) => setEditingCheck({ ...editingCheck, expiry_date: e.target.value })} /></Field>
                <Field label="Verified by"><input className={inputCls} value={editingCheck.verified_by} onChange={(e) => setEditingCheck({ ...editingCheck, verified_by: e.target.value })} /></Field>
                <Field label="Verified date"><input type="date" className={inputCls} value={editingCheck.verified_date} onChange={(e) => setEditingCheck({ ...editingCheck, verified_date: e.target.value })} /></Field>
                <Field label="Evidence file URL"><input className={inputCls} value={editingCheck.evidence_file_url} onChange={(e) => setEditingCheck({ ...editingCheck, evidence_file_url: e.target.value })} /></Field>
              </div>
              <Field label="Notes"><textarea className={`${inputCls} h-16 py-2`} value={editingCheck.notes} onChange={(e) => setEditingCheck({ ...editingCheck, notes: e.target.value })} /></Field>
              <div className="flex gap-2">
                <Button size="sm" onClick={saveCheck} disabled={saving} className="rounded-xl font-bold text-xs gap-2">{saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Check</Button>
                <Button size="sm" variant="outline" onClick={() => setEditingCheck(null)} className="rounded-xl font-bold text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {checks.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">No screening checks recorded yet.</div>
          ) : checks.map((c) => {
            const expired = c.expiry_date && c.expiry_date < today;
            return (
              <div key={c.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-sm">{c.staff_name} <span className="text-[11px] font-normal text-muted-foreground">· {c.check_type}</span></p>
                  <p className="text-[11px] text-muted-foreground">
                    {c.reference_number || "No reference"} · {c.expiry_date ? `expires ${formatDate(c.expiry_date)}` : "no expiry recorded"}
                    {c.verified_by ? ` · verified by ${c.verified_by}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {expired && c.status === "Cleared" && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 flex items-center gap-1"><AlertTriangle size={10} /> Expired</span>}
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${c.status === "Cleared" ? "bg-emerald-100 text-emerald-700" : c.status === "Excluded" || c.status === "Expired" ? "bg-rose-100 text-rose-700" : "bg-secondary text-muted-foreground"}`}>{c.status}</span>
                  <Button size="sm" variant="outline" onClick={() => { setEditingCheck({ ...EMPTY_CHECK, ...c }); setMsg(""); }} className="rounded-xl text-xs font-bold h-7 px-2">Edit</Button>
                </div>
              </div>
            );
          })}
        </TabsContent>

        {/* ENGAGEMENTS */}
        <TabsContent value="engagements" className="mt-4 space-y-3">
          <Button size="sm" onClick={() => { setEditingEng({ ...EMPTY_ENG }); setMsg(""); }} className="rounded-xl font-bold text-xs gap-2"><Plus size={13} /> Add Engagement</Button>
          {msg && <p className="text-xs font-bold text-rose-600">{msg}</p>}

          {editingEng && (
            <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-3">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <Field label="Staff member">
                  <select className={inputCls} value={editingEng.staff_name} onChange={(e) => pickStaff(setEditingEng, editingEng, e.target.value)}>
                    <option value="">Select...</option>
                    {staff.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                  </select>
                </Field>
                <Field label="Engagement type">
                  <select className={inputCls} value={editingEng.engagement_type} onChange={(e) => setEditingEng({ ...editingEng, engagement_type: e.target.value })}>
                    {ENG_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Status">
                  <select className={inputCls} value={editingEng.status} onChange={(e) => setEditingEng({ ...editingEng, status: e.target.value })}>
                    {ENG_STATUS.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Role / position"><input className={inputCls} value={editingEng.role_title} onChange={(e) => setEditingEng({ ...editingEng, role_title: e.target.value })} /></Field>
                <Field label="Start date"><input type="date" className={inputCls} value={editingEng.start_date} onChange={(e) => setEditingEng({ ...editingEng, start_date: e.target.value })} /></Field>
                <Field label="End date"><input type="date" className={inputCls} value={editingEng.end_date} onChange={(e) => setEditingEng({ ...editingEng, end_date: e.target.value })} /></Field>
                <Field label="Agreement signed date"><input type="date" className={inputCls} value={editingEng.agreement_signed_date} onChange={(e) => setEditingEng({ ...editingEng, agreement_signed_date: e.target.value })} /></Field>
                <Field label="Induction completed"><input type="date" className={inputCls} value={editingEng.induction_completed_date} onChange={(e) => setEditingEng({ ...editingEng, induction_completed_date: e.target.value })} /></Field>
                <Field label="Induction delivered by"><input className={inputCls} value={editingEng.induction_by} onChange={(e) => setEditingEng({ ...editingEng, induction_by: e.target.value })} /></Field>
                <Field label="Code of conduct signed"><input type="date" className={inputCls} value={editingEng.code_of_conduct_signed_date} onChange={(e) => setEditingEng({ ...editingEng, code_of_conduct_signed_date: e.target.value })} /></Field>
                <Field label="Supervision frequency"><input className={inputCls} value={editingEng.supervision_frequency} onChange={(e) => setEditingEng({ ...editingEng, supervision_frequency: e.target.value })} /></Field>
                <Field label="Probation end"><input type="date" className={inputCls} value={editingEng.probation_end} onChange={(e) => setEditingEng({ ...editingEng, probation_end: e.target.value })} /></Field>
              </div>
              <Field label="Notes"><textarea className={`${inputCls} h-16 py-2`} value={editingEng.notes} onChange={(e) => setEditingEng({ ...editingEng, notes: e.target.value })} /></Field>
              <div className="flex gap-2">
                <Button size="sm" onClick={saveEng} disabled={saving} className="rounded-xl font-bold text-xs gap-2">{saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Engagement</Button>
                <Button size="sm" variant="outline" onClick={() => setEditingEng(null)} className="rounded-xl font-bold text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {engs.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">No engagement records yet.</div>
          ) : engs.map((e) => (
            <div key={e.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-sm">{e.staff_name} <span className="text-[11px] font-normal text-muted-foreground">· {e.engagement_type} · {e.role_title || "—"}</span></p>
                <p className="text-[11px] text-muted-foreground">
                  {e.start_date ? `from ${formatDate(e.start_date)}` : "no start date"}{e.end_date ? ` to ${formatDate(e.end_date)}` : ""}
                  {e.induction_completed_date ? ` · inducted ${formatDate(e.induction_completed_date)}` : " · induction not recorded"}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${e.status === "Active" ? "bg-emerald-100 text-emerald-700" : e.status === "Suspended" ? "bg-amber-100 text-amber-700" : "bg-secondary text-muted-foreground"}`}>{e.status}</span>
                <Button size="sm" variant="outline" onClick={() => { setEditingEng({ ...EMPTY_ENG, ...e }); setMsg(""); }} className="rounded-xl text-xs font-bold h-7 px-2">Edit</Button>
              </div>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}