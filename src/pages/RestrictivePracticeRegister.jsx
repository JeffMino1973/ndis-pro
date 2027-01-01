import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { ShieldAlert, Plus, Loader2, Save, AlertTriangle, CheckCircle2, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";
import RPReviewDialog from "@/components/rp/RPReviewDialog";
import { restrictivePracticeAuthorisation } from "@/utils/reportingDeadlines";

const PRACTICE_TYPES = ["Chemical Restraint", "Mechanical Restraint", "Physical Restraint", "Environmental Restraint", "Seclusion"];
const AUTH_TYPES = ["BSP Authorisation (Senior Practitioner)", "Tribunal Order", "Informed Consent (Unregulated)"];
const inputCls = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1";

const EMPTY = {
  participant_name: "", practice_type: "Chemical Restraint", description: "",
  authorisation_type: AUTH_TYPES[0], authorised_by: "", authorisation_reference: "",
  authorisation_date: "", authorisation_expiry: "",
  bsp_in_place: false, bsp_practitioner: "", bsp_expiry: "",
  status: "Pending", reduction_goal: "", monitoring_frequency: "Monthly",
  last_review_date: "", next_review_date: "", reviews: [],
};

function Field({ label, children }) {
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

/** Valid only when Active with an authorisation in date and a BSP in place where required. */
function authorisationState(a, today) {
  if (a.status === "Withdrawn") return { state: "Withdrawn", color: "bg-secondary text-muted-foreground" };
  if (a.status === "Pending") return { state: "Pending", color: "bg-amber-100 text-amber-700" };
  if (a.authorisation_expiry && a.authorisation_expiry < today) return { state: "Expired", color: "bg-rose-100 text-rose-700" };
  const soon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  if (a.authorisation_expiry && a.authorisation_expiry <= soon) return { state: "Expiring soon", color: "bg-amber-100 text-amber-700" };
  if (!a.bsp_in_place && a.authorisation_type !== "Informed Consent (Unregulated)") return { state: "No BSP", color: "bg-rose-100 text-rose-700" };
  return { state: "Active", color: "bg-emerald-100 text-emerald-700" };
}

export default function RestrictivePracticeRegister() {
  const [records, setRecords] = useState([]);
  const [episodes, setEpisodes] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [reviewing, setReviewing] = useState(null);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));

  const load = async () => {
    const [a, e, p] = await Promise.all([
      base44.entities.RestrictivePracticeAuthorisation.list("-created_date"),
      base44.entities.RestrictivePractice.list("-episode_date", 500),
      base44.entities.Participant.list(),
    ]);
    setRecords(a || []);
    setEpisodes(e || []);
    setParticipants(p || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);

  const save = async () => {
    const d = editing;
    setMsg("");
    if (!d.participant_name || !d.practice_type) { setMsg("Participant and practice type are required."); return; }
    if (d.status === "Active") {
      if (!d.authorised_by || !d.authorisation_date || !d.authorisation_expiry) {
        setMsg("An Active authorisation needs who authorised it, the authorisation date and the expiry date.");
        return;
      }
    }
    setSaving(true);
    const payload = { ...d };
    const id = payload.id;
    delete payload.id; delete payload.created_date; delete payload.updated_date; delete payload.created_by_id;
    if (id) await base44.entities.RestrictivePracticeAuthorisation.update(id, payload);
    else await base44.entities.RestrictivePracticeAuthorisation.create(payload);
    await load();
    setSaving(false);
    setEditing(null);
  };

  const set = (f, v) => setEditing((p) => ({ ...p, [f]: v }));

  const dueForReview = records.filter(
    (r) => r.status === "Active" && (!r.next_review_date || r.next_review_date <= today)
  );

  const monthEpisodes = useMemo(
    () => episodes.filter((e) => (e.episode_date || "").startsWith(month)),
    [episodes, month]
  );

  const monthly = useMemo(() => {
    const map = {};
    monthEpisodes.forEach((e) => {
      const key = e.participant_name || "Unknown";
      map[key] = map[key] || { participant: key, episodes: 0, unauthorised: 0, reported: 0 };
      map[key].episodes += 1;
      if (!restrictivePracticeAuthorisation(e).authorised) map[key].unauthorised += 1;
      if (e.reported_to_commission) map[key].reported += 1;
    });
    return Object.values(map).sort((a, b) => b.episodes - a.episodes);
  }, [monthEpisodes]);

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><ShieldAlert size={20} className="text-primary" /></div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Restrictive Practice Authorisations</h2>
          <p className="text-muted-foreground text-sm">Authorisation register, monitoring reviews and monthly reporting</p>
        </div>
      </div>

      {dueForReview.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-800 font-bold flex items-center gap-2">
          <AlertTriangle size={16} /> {dueForReview.length} active authorisation(s) are due for a monitoring review.
        </div>
      )}

      <Tabs defaultValue="register">
        <TabsList className="rounded-xl">
          <TabsTrigger value="register" className="rounded-lg">Authorisations</TabsTrigger>
          <TabsTrigger value="monitoring" className="rounded-lg">Monitoring</TabsTrigger>
          <TabsTrigger value="monthly" className="rounded-lg">Monthly Report</TabsTrigger>
        </TabsList>

        {/* AUTHORISATIONS */}
        <TabsContent value="register" className="mt-4 space-y-3">
          <Button size="sm" onClick={() => { setEditing({ ...EMPTY }); setMsg(""); }} className="rounded-xl font-bold text-xs gap-2"><Plus size={13} /> Add Authorisation</Button>
          {msg && <p className="text-xs font-bold text-rose-600">{msg}</p>}

          {editing && (
            <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-3">
              <h3 className="font-black text-sm">{editing.id ? `Edit ${editing.participant_name} · ${editing.practice_type}` : "New authorisation"}</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <Field label="Participant">
                  <select className={inputCls} value={editing.participant_name} onChange={(e) => set("participant_name", e.target.value)}>
                    <option value="">Select...</option>
                    {participants.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                  </select>
                </Field>
                <Field label="Practice type">
                  <select className={inputCls} value={editing.practice_type} onChange={(e) => set("practice_type", e.target.value)}>
                    {PRACTICE_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Authorisation type">
                  <select className={inputCls} value={editing.authorisation_type} onChange={(e) => set("authorisation_type", e.target.value)}>
                    {AUTH_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Field label="Authorised by"><input className={inputCls} value={editing.authorised_by} onChange={(e) => set("authorised_by", e.target.value)} /></Field>
                <Field label="Authorisation reference"><input className={inputCls} value={editing.authorisation_reference} onChange={(e) => set("authorisation_reference", e.target.value)} /></Field>
                <Field label="Status">
                  <select className={inputCls} value={editing.status} onChange={(e) => set("status", e.target.value)}>
                    {["Pending", "Active", "Withdrawn"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Authorisation date"><input type="date" className={inputCls} value={editing.authorisation_date} onChange={(e) => set("authorisation_date", e.target.value)} /></Field>
                <Field label="Authorisation expiry"><input type="date" className={inputCls} value={editing.authorisation_expiry} onChange={(e) => set("authorisation_expiry", e.target.value)} /></Field>
                <Field label="BSP practitioner"><input className={inputCls} value={editing.bsp_practitioner} onChange={(e) => set("bsp_practitioner", e.target.value)} /></Field>
                <Field label="BSP expiry"><input type="date" className={inputCls} value={editing.bsp_expiry} onChange={(e) => set("bsp_expiry", e.target.value)} /></Field>
                <Field label="Monitoring frequency">
                  <select className={inputCls} value={editing.monitoring_frequency} onChange={(e) => set("monitoring_frequency", e.target.value)}>
                    {["Monthly", "Quarterly"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Next review date"><input type="date" className={inputCls} value={editing.next_review_date} onChange={(e) => set("next_review_date", e.target.value)} /></Field>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold">
                <input type="checkbox" checked={!!editing.bsp_in_place} onChange={(e) => set("bsp_in_place", e.target.checked)} />
                Behaviour Support Plan in place
              </label>
              <Field label="Reduction / elimination goal"><input className={inputCls} value={editing.reduction_goal} onChange={(e) => set("reduction_goal", e.target.value)} /></Field>
              <Field label="Description of practice"><textarea className={`${inputCls} h-16 py-2`} value={editing.description} onChange={(e) => set("description", e.target.value)} /></Field>
              <div className="flex gap-2">
                <Button size="sm" onClick={save} disabled={saving} className="rounded-xl font-bold text-xs gap-2">{saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Authorisation</Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(null)} className="rounded-xl font-bold text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {records.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">
              No authorisations recorded yet.
            </div>
          ) : records.map((r) => {
            const st = authorisationState(r, today);
            return (
              <div key={r.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-sm">{r.participant_name} <span className="text-[11px] font-normal text-muted-foreground">· {r.practice_type}</span></p>
                  <p className="text-[11px] text-muted-foreground">
                    {r.authorised_by || "No authoriser"} · expires {formatDate(r.authorisation_expiry) || "—"}
                    {r.bsp_in_place ? ` · BSP ${r.bsp_practitioner || "in place"}` : " · no BSP"}
                    {r.next_review_date ? ` · next review ${formatDate(r.next_review_date)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${st.color}`}>{st.state}</span>
                  <Button size="sm" variant="outline" onClick={() => setReviewing(r)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1"><ClipboardCheck size={11} /> Review</Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditing({ ...EMPTY, ...r }); setMsg(""); }} className="rounded-xl text-xs font-bold h-7 px-2">Edit</Button>
                </div>
              </div>
            );
          })}
        </TabsContent>

        {/* MONITORING */}
        <TabsContent value="monitoring" className="mt-4 space-y-2">
          {records.filter((r) => r.status !== "Withdrawn").map((r) => (
            <div key={r.id} className="bg-card border border-border rounded-xl p-4 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-sm">{r.participant_name} · {r.practice_type}</p>
                <Button size="sm" variant="outline" onClick={() => setReviewing(r)} className="rounded-xl text-xs font-bold h-7 px-2">Record review</Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Last review {formatDate(r.last_review_date) || "—"} · next due {formatDate(r.next_review_date) || "not set"}
                {(!r.next_review_date || r.next_review_date <= today) ? " · overdue" : ""}
              </p>
              {(r.reviews || []).slice().reverse().slice(0, 3).map((rv, i) => (
                <p key={i} className="text-[11px] text-muted-foreground">
                  {formatDate((rv.at || "").slice(0, 10))} · {rv.outcome} · {rv.notes}
                </p>
              ))}
            </div>
          ))}
        </TabsContent>

        {/* MONTHLY REPORT */}
        <TabsContent value="monthly" className="mt-4 space-y-3">
          <div className="flex items-center gap-3">
            <label className="text-xs font-bold text-muted-foreground">Month</label>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm" />
            <p className="text-xs text-muted-foreground">{monthEpisodes.length} episode(s) recorded</p>
          </div>
          {monthly.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">No restrictive practice episodes in this month.</div>
          ) : (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-secondary text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  <tr><th className="px-4 py-3">Participant</th><th className="px-4 py-3">Episodes</th><th className="px-4 py-3">Unauthorised</th><th className="px-4 py-3">Reported to Commission</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {monthly.map((row) => (
                    <tr key={row.participant}>
                      <td className="px-4 py-3 font-bold">{row.participant}</td>
                      <td className="px-4 py-3">{row.episodes}</td>
                      <td className={`px-4 py-3 font-bold ${row.unauthorised ? "text-rose-600" : "text-emerald-600"}`}>{row.unauthorised}</td>
                      <td className="px-4 py-3">{row.reported}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {reviewing && <RPReviewDialog auth={reviewing} onClose={() => setReviewing(null)} onSaved={load} />}
    </div>
  );
}