import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { BadgeCheck, Plus, Loader2, Save, AlertTriangle, RefreshCw, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { logAudit } from "@/utils/auditLog";

const SOURCES = ["ProviderRegister", "InsurancePolicy", "Manual"];
const inputCls = "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1";

const EMPTY = {
  claim_key: "", label: "", statement: "", source_entity: "ProviderRegister",
  verified: false, evidence_summary: "", verified_by: "", verified_date: "", review_date: "", active: true,
};

function Field({ label, children }) {
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

export default function PublicClaims() {
  const [claims, setClaims] = useState([]);
  const [registers, setRegisters] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const load = async () => {
    const [c, r, p] = await Promise.all([
      base44.entities.PublicClaim.list("-created_date"),
      base44.entities.ProviderRegister.list(),
      base44.entities.InsurancePolicy.list(),
    ]);
    setClaims(c || []); setRegisters(r || []); setPolicies(p || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const set = (f, v) => setEditing((p) => ({ ...p, [f]: v }));

  const save = async () => {
    const d = editing;
    setMsg("");
    if (!d.claim_key?.trim() || !d.label?.trim()) { setMsg("Claim key and public label are required."); return; }
    if (d.verified && (!d.evidence_summary?.trim() || !d.verified_by?.trim() || !d.verified_date)) {
      setMsg("A claim can only be marked verified with an evidence summary, who verified it and the date.");
      return;
    }
    setSaving(true);
    const payload = { ...d };
    const id = payload.id;
    delete payload.id; delete payload.created_date; delete payload.updated_date; delete payload.created_by_id;
    if (id) await base44.entities.PublicClaim.update(id, payload);
    else await base44.entities.PublicClaim.create(payload);
    await logAudit(id ? "update" : "create", "PublicClaim", id || "", d.label, `Verified: ${payload.verified ? "yes" : "no"}`);
    await load();
    setSaving(false);
    setEditing(null);
  };

  // Verification comes from the registers, not from a tick box
  const registerVerdict = (source) => {
    if (source === "ProviderRegister") {
      const ok = registers.some((r) => r.registration_status === "Registered" && r.evidence_status === "Verified");
      return { verified: ok, note: ok ? "Registration recorded and evidence verified in the Provider Register" : "No Provider Register record with status Registered and evidence Verified" };
    }
    if (source === "InsurancePolicy") {
      const ok = policies.some((p) => p.in_force_status === "In force" && (!p.expiry_date || p.expiry_date >= today));
      return { verified: ok, note: ok ? "An in-force insurance policy is recorded" : "No in-force, unexpired insurance policy recorded" };
    }
    return null;
  };

  const syncClaims = async () => {
    const me = await base44.auth.me();
    let changed = 0;
    for (const c of claims) {
      const v = registerVerdict(c.source_entity);
      if (!v) continue;
      if (c.verified !== v.verified) {
        await base44.entities.PublicClaim.update(c.id, {
          verified: v.verified,
          verified_by: v.verified ? (me?.email || "") : "",
          verified_date: v.verified ? today : "",
          evidence_summary: v.verified ? v.note : c.evidence_summary,
        });
        changed += 1;
      }
    }
    await logAudit("update", "PublicClaim", "", "Public claims", `Register sync: ${changed} claim(s) updated`);
    await load();
    window.alert(changed === 0 ? "All claims already match the registers." : `${changed} claim(s) updated from the registers.`);
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><BadgeCheck size={20} className="text-primary" /></div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Public Claims</h2>
          <p className="text-muted-foreground text-sm">Claims shown on the public website — only verified claims are visible to visitors</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => { setEditing({ ...EMPTY }); setMsg(""); }} className="rounded-xl font-bold text-xs gap-1.5"><Plus size={13} /> Add Claim</Button>
        <Button size="sm" variant="outline" onClick={syncClaims} className="rounded-xl font-bold text-xs gap-1.5"><RefreshCw size={13} /> Sync verification from registers</Button>
      </div>
      {msg && <p className="text-xs font-bold text-rose-600">{msg}</p>}

      {editing && (
        <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-3">
          <h3 className="font-black text-sm">{editing.id ? "Edit claim" : "New public claim"}</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Field label="Claim key"><input className={inputCls} value={editing.claim_key} onChange={(e) => set("claim_key", e.target.value)} placeholder="e.g. ndis_registered" /></Field>
            <Field label="Public label"><input className={inputCls} value={editing.label} onChange={(e) => set("label", e.target.value)} placeholder="e.g. Verified NDIS Provider" /></Field>
            <Field label="Verified against">
              <select className={inputCls} value={editing.source_entity} onChange={(e) => set("source_entity", e.target.value)}>
                {SOURCES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Verified by"><input className={inputCls} value={editing.verified_by} onChange={(e) => set("verified_by", e.target.value)} /></Field>
            <Field label="Verified date"><input type="date" className={inputCls} value={editing.verified_date} onChange={(e) => set("verified_date", e.target.value)} /></Field>
            <Field label="Review date"><input type="date" className={inputCls} value={editing.review_date} onChange={(e) => set("review_date", e.target.value)} /></Field>
          </div>
          <Field label="Statement"><textarea className={`${inputCls} h-16 py-2`} value={editing.statement} onChange={(e) => set("statement", e.target.value)} /></Field>
          <Field label="Evidence summary"><textarea className={`${inputCls} h-16 py-2`} value={editing.evidence_summary} onChange={(e) => set("evidence_summary", e.target.value)} /></Field>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={!!editing.verified} onChange={(e) => set("verified", e.target.checked)} />
              Verified — safe to show publicly
            </label>
            <label className="flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={editing.active !== false} onChange={(e) => set("active", e.target.checked)} />
              Show on website
            </label>
          </div>
          {editing.source_entity !== "Manual" && (
            <p className="text-[11px] text-muted-foreground">
              Register check: {registerVerdict(editing.source_entity)?.verified ? "Supported by the register" : `Not supported — ${registerVerdict(editing.source_entity)?.note}`}
            </p>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={saving} className="rounded-xl font-bold text-xs gap-1.5">
              {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Claim
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(null)} className="rounded-xl font-bold text-xs">Cancel</Button>
          </div>
        </div>
      )}

      {claims.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">
          No public claims yet. Until a claim is verified, the website shows no accreditation badges.
        </div>
      ) : claims.map((c) => {
        const verdict = registerVerdict(c.source_entity);
        const unsupported = c.verified && verdict && !verdict.verified;
        const stale = c.review_date && c.review_date < today;
        return (
          <div key={c.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-sm">{c.label} <span className="text-[11px] font-normal text-muted-foreground">· {c.claim_key}</span></p>
              <p className="text-[11px] text-muted-foreground">
                {c.source_entity}{c.verified_by ? ` · verified by ${c.verified_by}` : ""}{c.verified_date ? ` ${formatDate(c.verified_date)}` : ""}
                {c.review_date ? ` · review ${formatDate(c.review_date)}` : ""}
              </p>
              {c.evidence_summary && <p className="text-[11px] text-muted-foreground">Evidence: {c.evidence_summary}</p>}
              {unsupported && <p className="text-[11px] font-bold text-rose-700 flex items-center gap-1"><AlertTriangle size={11} /> Register no longer supports this claim — {verdict.note}</p>}
              {stale && <p className="text-[11px] font-bold text-amber-700">Review date has passed.</p>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {c.verified
                ? <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 flex items-center gap-1"><CheckCircle2 size={10} /> Verified</span>
                : <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-secondary text-muted-foreground flex items-center gap-1"><XCircle size={10} /> Not verified</span>}
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${c.active !== false ? "bg-blue-100 text-blue-700" : "bg-secondary text-muted-foreground"}`}>{c.active !== false ? "On website" : "Hidden"}</span>
              <Button size="sm" variant="outline" onClick={() => { setEditing({ ...EMPTY, ...c }); setMsg(""); }} className="rounded-xl text-xs font-bold h-7 px-2">Edit</Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}