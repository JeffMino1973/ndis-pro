import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Loader2, Save, ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { todayStr } from "@/utils/abn";

const EMPTY = {
  insurer: "",
  policy_number: "",
  policy_type: "Public Liability",
  covered_entity: "",
  coverage_limit: "",
  exclusions: "",
  activities_declared: "",
  workers_declared: "",
  worker_basis: "Named workers",
  in_force_status: "Unverified",
  broker_name: "",
  broker_confirmed_date: "",
  expiry_date: "",
  renewal_action: "",
  risk_review_notes: "",
  approved_by: "",
  review_date: "",
  evidence_file_url: "",
};

const inputCls = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1";

function Field({ label, children }) {
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

const splitList = (v) => (v || "").split(",").map((s) => s.trim()).filter(Boolean);

export default function InsurancePanel() {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState(null);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    const data = await base44.entities.InsurancePolicy.list("-created_date");
    setPolicies(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const startNew = () => {
    setDrafts((d) => ({ ...d, new: { ...EMPTY } }));
    setExpanded("new");
    setMsg(null);
  };

  const edit = (p) => {
    if (expanded === p.id) { setExpanded(null); return; }
    setDrafts((d) => ({ ...d, [p.id]: { ...EMPTY, ...p, activities_declared: (p.activities_declared || []).join(", ") } }));
    setExpanded(p.id);
    setMsg(null);
  };

  const setField = (key, field, value) => setDrafts((d) => ({ ...d, [key]: { ...d[key], [field]: value } }));

  const save = async (key, existing) => {
    const d = drafts[key];
    const today = todayStr();
    if (!d.policy_number?.trim()) {
      setMsg({ ok: false, text: "A policy number is required." });
      return;
    }
    if (d.in_force_status === "In force") {
      if (!d.expiry_date || d.expiry_date < today) {
        setMsg({ ok: false, text: "An expired policy cannot be marked In force." });
        return;
      }
      if (!d.broker_confirmed_date || !d.evidence_file_url) {
        setMsg({ ok: false, text: "In force needs the broker confirmation date and the certificate of currency." });
        return;
      }
    }
    setSaving(key);
    setMsg(null);
    const me = await base44.auth.me();
    const payload = {
      ...d,
      activities_declared: splitList(d.activities_declared),
    };
    delete payload.id;

    const historyEntry = {
      at: new Date().toISOString(),
      by: me?.email || "unknown",
      action: existing && existing.in_force_status !== d.in_force_status
        ? `In-force status: ${existing.in_force_status} → ${d.in_force_status}`
        : existing ? "Policy updated" : "Policy added",
    };

    if (existing) {
      await base44.entities.InsurancePolicy.update(existing.id, {
        ...payload,
        history: [...(existing.history || []), historyEntry],
      });
    } else {
      await base44.entities.InsurancePolicy.create({ ...payload, history: [historyEntry] });
    }
    await load();
    setExpanded(null);
    setSaving(null);
    setMsg({ ok: true, text: "Saved." });
  };

  if (loading) return <div className="flex justify-center py-10"><Loader2 size={24} className="animate-spin text-muted-foreground" /></div>;

  const today = todayStr();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground max-w-2xl">
          Insurer and policy details with the evidence needed before any policy is treated as in force. Coverage and scope are
          never determined automatically — a person records the broker confirmation and the approved risk review.
        </p>
        <Button size="sm" onClick={startNew} className="rounded-xl font-bold text-xs gap-2">
          <Plus size={13} /> Add Policy
        </Button>
      </div>

      {msg && <p className={`text-xs font-bold ${msg.ok ? "text-emerald-600" : "text-rose-600"}`}>{msg.text}</p>}

      {expanded === "new" && drafts.new && (
        <PolicyForm
          draft={drafts.new}
          onChange={(f, v) => setField("new", f, v)}
          onSave={() => save("new", null)}
          onCancel={() => setExpanded(null)}
          saving={saving === "new"}
        />
      )}

      {policies.length === 0 && expanded !== "new" && (
        <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">
          No policies recorded.
        </div>
      )}

      {policies.map((p) => {
        const expired = p.expiry_date && p.expiry_date < today;
        const days = p.expiry_date ? Math.ceil((new Date(p.expiry_date) - new Date()) / 86400000) : null;
        const expiringSoon = days !== null && days >= 0 && days <= 30;
        return (
          <div key={p.id} className="bg-card border border-border rounded-2xl overflow-hidden">
            <button onClick={() => edit(p)} className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-secondary/40">
              <div className="min-w-0">
                <p className="font-bold text-sm truncate">{p.policy_type} · {p.insurer || "—"}</p>
                <p className="text-[11px] text-muted-foreground">
                  Policy {p.policy_number} · covers {p.covered_entity || "—"} · expires {formatDate(p.expiry_date) || "—"}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {expired && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 flex items-center gap-1">
                    <AlertTriangle size={10} /> Expired
                  </span>
                )}
                {!expired && expiringSoon && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 flex items-center gap-1">
                    <AlertTriangle size={10} /> Renews in {days}d
                  </span>
                )}
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  p.in_force_status === "In force" ? "bg-emerald-100 text-emerald-700" : "bg-secondary text-muted-foreground"
                }`}>{p.in_force_status}</span>
                {expanded === p.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </div>
            </button>

            {expanded === p.id && drafts[p.id] && (
              <div className="border-t border-border p-4 space-y-4">
                <PolicyForm
                  draft={drafts[p.id]}
                  onChange={(f, v) => setField(p.id, f, v)}
                  onSave={() => save(p.id, p)}
                  onCancel={() => setExpanded(null)}
                  saving={saving === p.id}
                  embedded
                />
                {(p.history || []).length > 0 && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-2">Approval History</p>
                    {p.history.map((h, i) => (
                      <p key={i} className="text-[11px] text-muted-foreground">{h.at?.slice(0, 10)} · {h.by} · {h.action}</p>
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

function PolicyForm({ draft: d, onChange, onSave, onCancel, saving, embedded }) {
  return (
    <div className={embedded ? "space-y-4" : "bg-card border border-border rounded-2xl p-4 space-y-4"}>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Field label="Insurer">
          <input className={inputCls} value={d.insurer} onChange={(e) => onChange("insurer", e.target.value)} />
        </Field>
        <Field label="Policy number">
          <input className={inputCls} value={d.policy_number} onChange={(e) => onChange("policy_number", e.target.value)} />
        </Field>
        <Field label="Policy type">
          <select className={inputCls} value={d.policy_type} onChange={(e) => onChange("policy_type", e.target.value)}>
            {["Public Liability", "Professional Indemnity", "Workers Compensation", "Motor Vehicle", "Other"].map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Covered entity">
          <input className={inputCls} value={d.covered_entity} onChange={(e) => onChange("covered_entity", e.target.value)} />
        </Field>
        <Field label="Coverage limit">
          <input className={inputCls} value={d.coverage_limit} onChange={(e) => onChange("coverage_limit", e.target.value)} />
        </Field>
        <Field label="Exclusions / conditions">
          <input className={inputCls} value={d.exclusions} onChange={(e) => onChange("exclusions", e.target.value)} />
        </Field>
        <Field label="Declared activities (comma separated)">
          <input className={inputCls} value={d.activities_declared} onChange={(e) => onChange("activities_declared", e.target.value)} />
        </Field>
        <Field label="Declared workers / contractors">
          <input className={inputCls} value={d.workers_declared} onChange={(e) => onChange("workers_declared", e.target.value)} />
        </Field>
        <Field label="Worker basis">
          <select className={inputCls} value={d.worker_basis} onChange={(e) => onChange("worker_basis", e.target.value)}>
            {["Named workers", "Hypothetical / not yet engaged", "Mixed"].map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="In-force status">
          <select className={inputCls} value={d.in_force_status} onChange={(e) => onChange("in_force_status", e.target.value)}>
            {["Unverified", "In force", "Expired", "Cancelled"].map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Broker">
          <input className={inputCls} value={d.broker_name} onChange={(e) => onChange("broker_name", e.target.value)} />
        </Field>
        <Field label="Broker confirmation date">
          <input type="date" className={inputCls} value={d.broker_confirmed_date} onChange={(e) => onChange("broker_confirmed_date", e.target.value)} />
        </Field>
        <Field label="Expiry date">
          <input type="date" className={inputCls} value={d.expiry_date} onChange={(e) => onChange("expiry_date", e.target.value)} />
        </Field>
        <Field label="Renewal action">
          <input className={inputCls} value={d.renewal_action} onChange={(e) => onChange("renewal_action", e.target.value)} />
        </Field>
        <Field label="Approved by">
          <input className={inputCls} value={d.approved_by} onChange={(e) => onChange("approved_by", e.target.value)} />
        </Field>
        <Field label="Review date">
          <input type="date" className={inputCls} value={d.review_date} onChange={(e) => onChange("review_date", e.target.value)} />
        </Field>
        <Field label="Certificate of currency URL (restricted vault)">
          <input className={inputCls} value={d.evidence_file_url} onChange={(e) => onChange("evidence_file_url", e.target.value)} />
        </Field>
      </div>

      <Field label="Approved risk review notes">
        <textarea className={`${inputCls} h-16 py-2`} value={d.risk_review_notes} onChange={(e) => onChange("risk_review_notes", e.target.value)} />
      </Field>

      <div className="flex gap-2">
        <Button size="sm" onClick={onSave} disabled={saving} className="rounded-xl font-bold text-xs gap-2">
          {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Policy
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} className="rounded-xl font-bold text-xs">Cancel</Button>
      </div>
    </div>
  );
}