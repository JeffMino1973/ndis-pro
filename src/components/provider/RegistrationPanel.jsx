import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, Save, AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isValidABN, formatABN, todayStr } from "@/utils/abn";

const EMPTY = {
  legal_entity_name: "",
  abn: "",
  trading_name: "",
  entity_type: "Company",
  key_personnel: "",
  registration_status: "Not applied",
  applicant_name: "",
  application_date: "",
  registration_number: "",
  certificate_ref: "",
  registration_groups: "",
  modules: "",
  service_locations: "",
  evidence_status: "Not provided",
  evidence_file_url: "",
  verified_by: "",
  verified_date: "",
  review_date: "",
  approved_by: "",
  approved_date: "",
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

export default function RegistrationPanel() {
  const [record, setRecord] = useState(null);
  const [draft, setDraft] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    const list = await base44.entities.ProviderRegister.list("-created_date");
    const r = (list || [])[0] || null;
    setRecord(r);
    setDraft(r ? {
      ...EMPTY,
      ...r,
      key_personnel: (r.key_personnel || []).map((k) => `${k.name} | ${k.role} | ${k.authority || ""}`).join(", "),
      registration_groups: (r.registration_groups || []).join(", "),
      modules: (r.modules || []).join(", "),
      service_locations: (r.service_locations || []).join(", "),
    } : EMPTY);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const set = (f, v) => setDraft((d) => ({ ...d, [f]: v }));

  const abnOk = !draft.abn || isValidABN(draft.abn);
  const today = todayStr();

  const save = async () => {
    if (!draft.legal_entity_name.trim()) {
      setMsg({ ok: false, text: "Legal entity name is required." });
      return;
    }
    if (draft.evidence_status === "Verified") {
      if (!isValidABN(draft.abn)) {
        setMsg({ ok: false, text: "ABN fails the checksum — a mismatched ABN cannot be marked verified." });
        return;
      }
      if (!draft.certificate_ref || !draft.evidence_file_url || !draft.verified_by || !draft.verified_date) {
        setMsg({ ok: false, text: "Verification needs a certificate reference, the evidence document, who verified it and the date." });
        return;
      }
    }
    if (draft.registration_status === "Registered" && draft.evidence_status !== "Verified") {
      setMsg({ ok: false, text: "Registration can only be marked Registered once the certificate is verified." });
      return;
    }

    setSaving(true);
    setMsg(null);
    const me = await base44.auth.me();

    const payload = {
      ...draft,
      key_personnel: splitList(draft.key_personnel).map((line) => {
        const [name, role, authority] = line.split("|").map((s) => (s || "").trim());
        return { name, role, authority };
      }).filter((k) => k.name),
      registration_groups: splitList(draft.registration_groups),
      modules: splitList(draft.modules),
      service_locations: splitList(draft.service_locations),
    };
    delete payload.id;

    const historyEntry = {
      at: new Date().toISOString(),
      by: me?.email || "unknown",
      action: record
        ? (record.registration_status !== draft.registration_status
          ? `Registration status: ${record.registration_status} → ${draft.registration_status}`
          : record.evidence_status !== draft.evidence_status
            ? `Evidence status: ${record.evidence_status} → ${draft.evidence_status}`
            : "Register updated")
        : "Register created",
    };

    if (record) {
      await base44.entities.ProviderRegister.update(record.id, {
        ...payload,
        history: [...(record.history || []), historyEntry],
      });
    } else {
      await base44.entities.ProviderRegister.create({ ...payload, history: [historyEntry] });
    }
    await load();
    setSaving(false);
    setMsg({ ok: true, text: "Saved." });
  };

  if (loading) return <div className="flex justify-center py-10"><Loader2 size={24} className="animate-spin text-muted-foreground" /></div>;

  const reviewOverdue = draft.review_date && draft.review_date < today;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground max-w-3xl">
        One record of who the provider legally is and what is actually registered. Nothing here changes public wording or contracts
        automatically — only a verified certificate scope and approved entity profile should ever be used for those.
      </p>

      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Field label="Legal entity name">
            <input className={inputCls} value={draft.legal_entity_name} onChange={(e) => set("legal_entity_name", e.target.value)} />
          </Field>
          <Field label="ABN">
            <input className={inputCls} value={draft.abn} onChange={(e) => set("abn", e.target.value)} placeholder="86 959 042 971" />
            {draft.abn && (
              <p className={`text-[10px] font-bold mt-1 ${abnOk ? "text-emerald-600" : "text-rose-600"}`}>
                {abnOk ? `Checksum valid · ${formatABN(draft.abn)}` : "ABN fails checksum"}
              </p>
            )}
          </Field>
          <Field label="Trading name">
            <input className={inputCls} value={draft.trading_name} onChange={(e) => set("trading_name", e.target.value)} />
          </Field>
          <Field label="Entity type">
            <select className={inputCls} value={draft.entity_type} onChange={(e) => set("entity_type", e.target.value)}>
              {["Sole trader", "Company", "Partnership", "Trust", "Incorporated association", "Other"].map((v) => <option key={v}>{v}</option>)}
            </select>
          </Field>
          <Field label="Registration status">
            <select className={inputCls} value={draft.registration_status} onChange={(e) => set("registration_status", e.target.value)}>
              {["Not applied", "Application submitted", "Registered", "Lapsed", "Surrendered"].map((v) => <option key={v}>{v}</option>)}
            </select>
          </Field>
          <Field label="Evidence status">
            <select className={inputCls} value={draft.evidence_status} onChange={(e) => set("evidence_status", e.target.value)}>
              {["Not provided", "Evidence provided", "Verified"].map((v) => <option key={v}>{v}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Key personnel & authority (one per line as: Name | Role | Authority — separate with commas)">
          <textarea className={`${inputCls} h-16 py-2`} value={draft.key_personnel} onChange={(e) => set("key_personnel", e.target.value)} />
        </Field>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Field label="Registration applicant">
            <input className={inputCls} value={draft.applicant_name} onChange={(e) => set("applicant_name", e.target.value)} />
          </Field>
          <Field label="Application date">
            <input type="date" className={inputCls} value={draft.application_date} onChange={(e) => set("application_date", e.target.value)} />
          </Field>
          <Field label="Registration number">
            <input className={inputCls} value={draft.registration_number} onChange={(e) => set("registration_number", e.target.value)} />
          </Field>
          <Field label="Certificate / scope reference">
            <input className={inputCls} value={draft.certificate_ref} onChange={(e) => set("certificate_ref", e.target.value)} />
          </Field>
          <Field label="Registration groups (comma separated)">
            <input className={inputCls} value={draft.registration_groups} onChange={(e) => set("registration_groups", e.target.value)} />
          </Field>
          <Field label="Modules (comma separated)">
            <input className={inputCls} value={draft.modules} onChange={(e) => set("modules", e.target.value)} />
          </Field>
          <Field label="Service locations (comma separated)">
            <input className={inputCls} value={draft.service_locations} onChange={(e) => set("service_locations", e.target.value)} />
          </Field>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Field label="Evidence document URL (restricted vault)">
            <input className={inputCls} value={draft.evidence_file_url} onChange={(e) => set("evidence_file_url", e.target.value)} />
          </Field>
          <Field label="Verified by">
            <input className={inputCls} value={draft.verified_by} onChange={(e) => set("verified_by", e.target.value)} />
          </Field>
          <Field label="Verified date">
            <input type="date" className={inputCls} value={draft.verified_date} onChange={(e) => set("verified_date", e.target.value)} />
          </Field>
          <Field label="Approved by">
            <input className={inputCls} value={draft.approved_by} onChange={(e) => set("approved_by", e.target.value)} />
          </Field>
          <Field label="Approved date">
            <input type="date" className={inputCls} value={draft.approved_date} onChange={(e) => set("approved_date", e.target.value)} />
          </Field>
          <Field label="Review date">
            <input type="date" className={inputCls} value={draft.review_date} onChange={(e) => set("review_date", e.target.value)} />
          </Field>
        </div>

        {reviewOverdue && (
          <p className="text-xs font-bold text-rose-600 flex items-center gap-1">
            <AlertTriangle size={13} /> Review date has passed — this register needs re-checking.
          </p>
        )}

        <div className="flex items-center gap-3">
          <Button size="sm" onClick={save} disabled={saving} className="rounded-xl font-bold text-xs gap-2">
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Register
          </Button>
          {msg && <p className={`text-xs font-bold ${msg.ok ? "text-emerald-600" : "text-rose-600"}`}>{msg.text}</p>}
        </div>
      </div>

      {record?.history?.length > 0 && (
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-2">Approval History</p>
          {record.history.map((h, i) => (
            <p key={i} className="text-[11px] text-muted-foreground">{h.at?.slice(0, 10)} · {h.by} · {h.action}</p>
          ))}
        </div>
      )}
    </div>
  );
}