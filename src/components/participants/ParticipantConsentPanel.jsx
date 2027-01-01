import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { FileCheck2, Plus, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { logAudit } from "@/utils/auditLog";

const CONSENT_TYPES = [
  "Collection & Use of Information",
  "Release of Information to Plan Manager",
  "Photography & Video",
  "Sharing with Family / Representative",
  "Transport Consent",
  "Service Agreement",
];
const CAPACITY = ["Participant", "Nominee", "Guardian", "Person Responsible"];
const inputCls = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1";

const EMPTY = {
  participant_name: "", consent_type: CONSENT_TYPES[0], granted_by: "", granted_by_relationship: "Participant",
  granted_date: "", expiry_date: "", status: "Granted", withdrawn_date: "", withdrawal_reason: "", notes: "",
};

export default function ParticipantConsentPanel({ participantName }) {
  const [consents, setConsents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    const rows = await base44.entities.ParticipantConsent.filter({ participant_name: participantName });
    setConsents(rows || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, [participantName]);

  const set = (f, v) => setEditing((p) => ({ ...p, [f]: v }));

  const save = async () => {
    const d = editing;
    setError("");
    if (!d.granted_by || !d.granted_date) { setError("Who granted the consent and the date are required."); return; }
    if (d.status === "Withdrawn" && !d.withdrawal_reason?.trim()) { setError("Record why the consent was withdrawn."); return; }
    setSaving(true);
    const payload = { ...d, participant_name: participantName };
    const id = payload.id;
    delete payload.id; delete payload.created_date; delete payload.updated_date; delete payload.created_by_id;
    if (id) await base44.entities.ParticipantConsent.update(id, payload);
    else await base44.entities.ParticipantConsent.create(payload);
    await logAudit("update", "ParticipantConsent", id || "", participantName, `Consent ${payload.consent_type}: ${payload.status}`);
    await load();
    setSaving(false);
    setEditing(null);
  };

  const today = new Date().toISOString().slice(0, 10);
  const effectiveStatus = (c) => {
    if (c.status === "Withdrawn") return { label: "Withdrawn", color: "bg-rose-100 text-rose-700" };
    if (c.expiry_date && c.expiry_date < today) return { label: "Expired", color: "bg-secondary text-muted-foreground" };
    return { label: "Granted", color: "bg-emerald-100 text-emerald-700" };
  };

  if (loading) return <div className="flex justify-center py-6"><Loader2 size={20} className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="bg-card border border-border rounded-3xl overflow-hidden">
      <div className="p-6 border-b border-border bg-secondary/50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCheck2 size={18} className="text-primary" />
          <h3 className="font-black text-lg">Consent Register</h3>
        </div>
        <Button size="sm" onClick={() => { setEditing({ ...EMPTY, participant_name: participantName }); setError(""); }} className="rounded-xl font-bold text-xs gap-1.5">
          <Plus size={13} /> Add Consent
        </Button>
      </div>

      <div className="p-6 space-y-3">
        {error && <p className="text-xs font-bold text-rose-600">{error}</p>}

        {editing && (
          <div className="border border-primary/30 rounded-2xl p-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-muted-foreground">Consent type</label>
                <select className={inputCls} value={editing.consent_type} onChange={(e) => set("consent_type", e.target.value)}>
                  {CONSENT_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-muted-foreground">Capacity</label>
                <select className={inputCls} value={editing.granted_by_relationship} onChange={(e) => set("granted_by_relationship", e.target.value)}>
                  {CAPACITY.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-muted-foreground">Granted by</label>
                <input className={inputCls} value={editing.granted_by} onChange={(e) => set("granted_by", e.target.value)} />
              </div>
              <div>
                <label className="text-[11px] font-bold text-muted-foreground">Status</label>
                <select className={inputCls} value={editing.status} onChange={(e) => set("status", e.target.value)}>
                  {["Granted", "Withdrawn", "Expired"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-muted-foreground">Granted date</label>
                <input type="date" className={inputCls} value={editing.granted_date} onChange={(e) => set("granted_date", e.target.value)} />
              </div>
              <div>
                <label className="text-[11px] font-bold text-muted-foreground">Expiry date</label>
                <input type="date" className={inputCls} value={editing.expiry_date} onChange={(e) => set("expiry_date", e.target.value)} />
              </div>
            </div>
            {editing.status === "Withdrawn" && (
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-muted-foreground">Withdrawn date</label>
                  <input type="date" className={inputCls} value={editing.withdrawn_date} onChange={(e) => set("withdrawn_date", e.target.value)} />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-muted-foreground">Withdrawal reason</label>
                  <input className={inputCls} value={editing.withdrawal_reason} onChange={(e) => set("withdrawal_reason", e.target.value)} />
                </div>
              </div>
            )}
            <div>
              <label className="text-[11px] font-bold text-muted-foreground">Notes</label>
              <input className={inputCls} value={editing.notes} onChange={(e) => set("notes", e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={saving} className="rounded-xl font-bold text-xs gap-1.5">
                {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Consent
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(null)} className="rounded-xl font-bold text-xs">Cancel</Button>
            </div>
          </div>
        )}

        {consents.length === 0 && !editing && (
          <p className="text-sm text-muted-foreground italic">No consent records for this participant yet.</p>
        )}

        {consents.map((c) => {
          const st = effectiveStatus(c);
          return (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 bg-secondary/50 rounded-xl p-3">
              <div className="min-w-0">
                <p className="font-bold text-sm">{c.consent_type}</p>
                <p className="text-[11px] text-muted-foreground">
                  {c.granted_by} ({c.granted_by_relationship}) · {formatDate(c.granted_date)}
                  {c.expiry_date ? ` · expires ${formatDate(c.expiry_date)}` : ""}
                  {c.withdrawal_reason ? ` · ${c.withdrawal_reason}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${st.color}`}>{st.label}</span>
                <Button size="sm" variant="outline" onClick={() => { setEditing({ ...EMPTY, ...c }); setError(""); }} className="rounded-xl text-xs font-bold h-7 px-2">Edit</Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}