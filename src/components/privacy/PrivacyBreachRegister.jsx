import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Loader2, AlertTriangle, ChevronDown, ChevronUp, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

const STATUSES = ["Open", "Contained", "Under Assessment", "Notification Due", "Submitted", "Closed"];
const RISKS = ["Low", "Medium", "High", "Critical"];
const DECISIONS = ["Undecided", "Not required", "Internal only", "NDIS Commission", "OAIC", "Both"];

const EMPTY = {
  title: "",
  status: "Open",
  risk_rating: "Medium",
  discovered_at: "",
  occurred_at: "",
  reported_by: "",
  description: "",
  affected_record_categories: "",
  estimated_individuals_affected: "",
  containment_actions: "",
  contained_at: "",
  evidence_refs: "",
  access_assessment: "",
  notification_decision: "Undecided",
  decision_reason: "",
  advisor_name: "",
  advisor_signoff_date: "",
  assessment_due_date: "",
  notification_due_date: "",
  external_submission_ref: "",
  external_submission_date: "",
  linked_incident_id: "",
  closure_verification: "",
  closed_date: "",
};

const today = () => new Date().toISOString().slice(0, 10);

function Field({ label, children }) {
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

const inputCls = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1";

export default function PrivacyBreachRegister() {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState(null);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    const data = await base44.entities.PrivacyBreach.list("-created_date");
    setCases(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const startNew = () => {
    setDrafts((d) => ({ ...d, new: { ...EMPTY, discovered_at: new Date().toISOString().slice(0, 16) } }));
    setExpanded("new");
    setMsg(null);
  };

  const edit = (c) => {
    if (expanded === c.id) { setExpanded(null); return; }
    setDrafts((d) => ({
      ...d,
      [c.id]: {
        ...EMPTY,
        ...c,
        affected_record_categories: (c.affected_record_categories || []).join(", "),
      },
    }));
    setExpanded(c.id);
    setMsg(null);
  };

  const setField = (key, field, value) => {
    setDrafts((d) => ({ ...d, [key]: { ...d[key], [field]: value } }));
  };

  const save = async (key, existing) => {
    const d = drafts[key];
    if (!d.title || !d.discovered_at) {
      setMsg({ ok: false, text: "A case needs a title and a discovery time." });
      return;
    }
    if (d.status === "Closed" && !d.closure_verification?.trim()) {
      setMsg({ ok: false, text: "A case can't be closed without a closure verification note." });
      return;
    }
    setSaving(key);
    setMsg(null);
    const me = await base44.auth.me();
    const payload = {
      ...d,
      affected_record_categories: d.affected_record_categories
        ? d.affected_record_categories.split(",").map((s) => s.trim()).filter(Boolean)
        : [],
      estimated_individuals_affected: d.estimated_individuals_affected ? Number(d.estimated_individuals_affected) : null,
    };
    const historyEntry = {
      at: new Date().toISOString(),
      by: me?.email || "unknown",
      action: existing && existing.status !== d.status
        ? `Status: ${existing.status} → ${d.status}`
        : existing ? "Case updated" : "Case opened",
    };

    if (existing) {
      await base44.entities.PrivacyBreach.update(existing.id, {
        ...payload,
        history: [...(existing.history || []), historyEntry],
      });
    } else {
      const year = new Date().getFullYear();
      const ref = `PB-${year}-${String(cases.length + 1).padStart(3, "0")}`;
      await base44.entities.PrivacyBreach.create({
        ...payload,
        case_ref: ref,
        history: [historyEntry],
      });
    }
    await load();
    setExpanded(null);
    setSaving(null);
    setMsg({ ok: true, text: "Saved." });
  };

  if (loading) return <div className="flex justify-center py-10"><Loader2 size={24} className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground max-w-2xl">
          Privacy-breach assessment, separate from participant incident classification. Nothing is sent to a regulator automatically —
          record the submission reference here once the owner has lodged it.
        </p>
        <Button size="sm" onClick={startNew} className="rounded-xl font-bold text-xs gap-2">
          <Plus size={13} /> New Case
        </Button>
      </div>

      {msg && <p className={`text-xs font-bold ${msg.ok ? "text-emerald-600" : "text-rose-600"}`}>{msg.text}</p>}

      {expanded === "new" && drafts.new && (
        <CaseForm
          draft={drafts.new}
          onChange={(f, v) => setField("new", f, v)}
          onSave={() => save("new", null)}
          onCancel={() => setExpanded(null)}
          saving={saving === "new"}
        />
      )}

      {cases.length === 0 && expanded !== "new" && (
        <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">
          No privacy cases recorded.
        </div>
      )}

      {cases.map((c) => {
        const overdueAssessment = c.status !== "Closed" && c.assessment_due_date && c.assessment_due_date < today();
        const overdueNotice = c.status !== "Closed" && c.notification_due_date && c.notification_due_date < today();
        return (
          <div key={c.id} className="bg-card border border-border rounded-2xl overflow-hidden">
            <button onClick={() => edit(c)} className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-secondary/40">
              <div className="min-w-0">
                <p className="text-xs font-black text-primary">{c.case_ref || "Case"}</p>
                <p className="font-bold text-sm truncate">{c.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  Discovered {c.discovered_at ? formatDate(c.discovered_at) : "—"} · {c.risk_rating || "—"} risk · {c.notification_decision}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {overdueAssessment && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 flex items-center gap-1">
                    <AlertTriangle size={10} /> Assessment overdue
                  </span>
                )}
                {overdueNotice && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 flex items-center gap-1">
                    <AlertTriangle size={10} /> Notice overdue
                  </span>
                )}
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-secondary text-foreground">{c.status}</span>
                {expanded === c.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </div>
            </button>

            {expanded === c.id && drafts[c.id] && (
              <div className="border-t border-border p-4 space-y-4">
                <CaseForm
                  draft={drafts[c.id]}
                  onChange={(f, v) => setField(c.id, f, v)}
                  onSave={() => save(c.id, c)}
                  onCancel={() => setExpanded(null)}
                  saving={saving === c.id}
                  embedded
                />
                {(c.history || []).length > 0 && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-2">Case History</p>
                    {c.history.map((h, i) => (
                      <p key={i} className="text-[11px] text-muted-foreground">
                        {formatDate(h.at)} · {h.by} · {h.action}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CaseForm({ draft, onChange, onSave, onCancel, saving, embedded }) {
  const d = draft;
  return (
    <div className={embedded ? "space-y-4" : "bg-card border border-border rounded-2xl p-4 space-y-4"}>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="Case title">
          <input className={inputCls} value={d.title} onChange={(e) => onChange("title", e.target.value)} placeholder="e.g. Email sent to wrong recipient" />
        </Field>
        <Field label="Status">
          <select className={inputCls} value={d.status} onChange={(e) => onChange("status", e.target.value)}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Risk rating">
          <select className={inputCls} value={d.risk_rating} onChange={(e) => onChange("risk_rating", e.target.value)}>
            {RISKS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Discovered at">
          <input type="datetime-local" className={inputCls} value={(d.discovered_at || "").slice(0, 16)} onChange={(e) => onChange("discovered_at", e.target.value)} />
        </Field>
        <Field label="Occurred at (if known)">
          <input type="datetime-local" className={inputCls} value={(d.occurred_at || "").slice(0, 16)} onChange={(e) => onChange("occurred_at", e.target.value)} />
        </Field>
        <Field label="Reported by">
          <input className={inputCls} value={d.reported_by} onChange={(e) => onChange("reported_by", e.target.value)} />
        </Field>
      </div>

      <Field label="What happened (no passwords, tokens or raw personal details)">
        <textarea className={`${inputCls} h-20 py-2`} value={d.description} onChange={(e) => onChange("description", e.target.value)} />
      </Field>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="Affected record categories (comma separated)">
          <input className={inputCls} value={d.affected_record_categories} onChange={(e) => onChange("affected_record_categories", e.target.value)} placeholder="e.g. Invoices, Contact details" />
        </Field>
        <Field label="Estimated individuals affected">
          <input type="number" className={inputCls} value={d.estimated_individuals_affected} onChange={(e) => onChange("estimated_individuals_affected", e.target.value)} />
        </Field>
        <Field label="Linked participant incident ID">
          <input className={inputCls} value={d.linked_incident_id} onChange={(e) => onChange("linked_incident_id", e.target.value)} />
        </Field>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Containment actions">
          <textarea className={`${inputCls} h-16 py-2`} value={d.containment_actions} onChange={(e) => onChange("containment_actions", e.target.value)} />
        </Field>
        <Field label="Access / exposure assessment">
          <textarea className={`${inputCls} h-16 py-2`} value={d.access_assessment} onChange={(e) => onChange("access_assessment", e.target.value)} />
        </Field>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="Contained at">
          <input type="datetime-local" className={inputCls} value={(d.contained_at || "").slice(0, 16)} onChange={(e) => onChange("contained_at", e.target.value)} />
        </Field>
        <Field label="Evidence references">
          <input className={inputCls} value={d.evidence_refs} onChange={(e) => onChange("evidence_refs", e.target.value)} />
        </Field>
        <Field label="Assessment due date">
          <input type="date" className={inputCls} value={d.assessment_due_date} onChange={(e) => onChange("assessment_due_date", e.target.value)} />
        </Field>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="Notification decision">
          <select className={inputCls} value={d.notification_decision} onChange={(e) => onChange("notification_decision", e.target.value)}>
            {DECISIONS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Decision reason">
          <input className={inputCls} value={d.decision_reason} onChange={(e) => onChange("decision_reason", e.target.value)} />
        </Field>
        <Field label="Notification due date">
          <input type="date" className={inputCls} value={d.notification_due_date} onChange={(e) => onChange("notification_due_date", e.target.value)} />
        </Field>
        <Field label="Advisor / privacy lead">
          <input className={inputCls} value={d.advisor_name} onChange={(e) => onChange("advisor_name", e.target.value)} />
        </Field>
        <Field label="Advisor sign-off date">
          <input type="date" className={inputCls} value={d.advisor_signoff_date} onChange={(e) => onChange("advisor_signoff_date", e.target.value)} />
        </Field>
        <Field label="External submission reference">
          <input className={inputCls} value={d.external_submission_ref} onChange={(e) => onChange("external_submission_ref", e.target.value)} />
        </Field>
        <Field label="External submission date">
          <input type="date" className={inputCls} value={d.external_submission_date} onChange={(e) => onChange("external_submission_date", e.target.value)} />
        </Field>
        <Field label="Closed date">
          <input type="date" className={inputCls} value={d.closed_date} onChange={(e) => onChange("closed_date", e.target.value)} />
        </Field>
      </div>

      <Field label="Closure verification (required to close)">
        <textarea className={`${inputCls} h-16 py-2`} value={d.closure_verification} onChange={(e) => onChange("closure_verification", e.target.value)} />
      </Field>

      <div className="flex gap-2">
        <Button size="sm" onClick={onSave} disabled={saving} className="rounded-xl font-bold text-xs gap-2">
          {saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />} Save Case
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} className="rounded-xl font-bold text-xs">Cancel</Button>
      </div>
    </div>
  );
}