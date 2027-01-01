import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { BookOpen, Plus, Search, Loader2, Save, AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";
import ReconcilePanel from "@/components/policy/ReconcilePanel";
import PolicyDocViewer from "@/components/policy/PolicyDocViewer";

const STATES = ["Unreviewed", "Reviewed", "Approved", "Published", "Superseded", "Withdrawn"];
const EMPTY = {
  policy_id: "",
  title: "",
  category: "",
  version: "1.0",
  state: "Unreviewed",
  owner: "",
  author: "",
  approved_by: "",
  approved_date: "",
  effective_date: "",
  review_date: "",
  source_ref: "",
  file_url: "",
  required_for_staff: false,
  acknowledge_by: "",
  notes: "",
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

export default function PolicyRegister() {
  const [records, setRecords] = useState([]);
  const [acks, setAcks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterState, setFilterState] = useState("all");
  const [editing, setEditing] = useState(null); // draft object, id present when editing
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const [viewing, setViewing] = useState(null);

  const load = async () => {
    const [r, a] = await Promise.all([
      base44.entities.PolicyRegister.list("-created_date"),
      base44.entities.PolicyAcknowledgement.list("-created_date"),
    ]);
    setRecords(r || []);
    setAcks(a || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing({ ...EMPTY }); setMsg(null); };
  const openEdit = (r) => { setEditing({ ...EMPTY, ...r }); setMsg(null); };
  const set = (f, v) => setEditing((d) => ({ ...d, [f]: v }));

  const save = async () => {
    const d = editing;
    if (!d.policy_id?.trim() || !d.title?.trim()) {
      setMsg({ ok: false, text: "Policy ID and title are required." });
      return;
    }
    const needsApproval = d.state === "Approved" || d.state === "Published";
    if (needsApproval) {
      if (!d.approved_by || !d.approved_date || !d.effective_date || !d.review_date) {
        setMsg({ ok: false, text: "Approved or Published needs an approver, approval date, effective date and review date." });
        return;
      }
      if (!d.file_url && !d.source_ref) {
        setMsg({ ok: false, text: "Approved or Published needs the document or a source reference." });
        return;
      }
    }

    setSaving(true);
    setMsg(null);
    const me = await base44.auth.me();
    const existing = d.id ? records.find((r) => r.id === d.id) : null;
    const payload = { ...d };
    delete payload.id;
    delete payload.history;
    delete payload.created_date;
    delete payload.updated_date;
    delete payload.created_by_id;

    const action = existing
      ? (existing.state !== d.state ? `State: ${existing.state} → ${d.state}` : `Version ${d.version} updated`)
      : `Registered v${d.version}`;
    const history = [...(existing?.history || []), { at: new Date().toISOString(), by: me?.email || "unknown", action }];

    let savedId = d.id;
    if (existing) {
      await base44.entities.PolicyRegister.update(d.id, { ...payload, history });
    } else {
      const created = await base44.entities.PolicyRegister.create({ ...payload, history });
      savedId = created?.id;
    }

    // Only one published version per policy ID — the previous one is archived, not deleted
    if (d.state === "Published") {
      const others = records.filter(
        (r) => r.id !== savedId &&
          (r.policy_id || "").toLowerCase() === d.policy_id.trim().toLowerCase() &&
          r.state === "Published"
      );
      for (const o of others) {
        await base44.entities.PolicyRegister.update(o.id, {
          state: "Superseded",
          history: [...(o.history || []), { at: new Date().toISOString(), by: me?.email || "unknown", action: `Superseded by v${d.version}` }],
        });
      }
    }

    await load();
    setEditing(null);
    setSaving(false);
    setMsg({ ok: true, text: "Saved." });
  };

  const ackCount = (r) =>
    acks.filter((a) => a.policy_id === r.policy_id && a.policy_version === r.version).length;

  const filtered = records.filter((r) => {
    const s = search.toLowerCase();
    const match = !s || r.policy_id?.toLowerCase().includes(s) || r.title?.toLowerCase().includes(s) || r.category?.toLowerCase().includes(s);
    return match && (filterState === "all" || r.state === filterState);
  }).sort((a, b) => (a.policy_id || "").localeCompare(b.policy_id || ""));

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center">
          <BookOpen size={20} className="text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Policy Register</h2>
          <p className="text-muted-foreground text-sm">Controlled versions — only an approved, published version is visible to staff</p>
        </div>
      </div>

      <Tabs defaultValue="register">
        <TabsList className="rounded-xl">
          <TabsTrigger value="register" className="rounded-lg">Register</TabsTrigger>
          <TabsTrigger value="reconcile" className="rounded-lg">Reconcile</TabsTrigger>
        </TabsList>

        <TabsContent value="register" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by ID, title or category..." className="pl-9" />
            </div>
            <select className="h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={filterState} onChange={(e) => setFilterState(e.target.value)}>
              <option value="all">All states</option>
              {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <Button size="sm" onClick={openNew} className="rounded-xl font-bold text-xs gap-2"><Plus size={13} /> Add Policy</Button>
          </div>

          {msg && <p className={`text-xs font-bold ${msg.ok ? "text-emerald-600" : "text-rose-600"}`}>{msg.text}</p>}

          {editing && (
            <div className="bg-card border border-primary/30 rounded-2xl p-5 space-y-4">
              <h3 className="font-black text-sm">{editing.id ? `Edit ${editing.policy_id}` : "New policy record"}</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <Field label="Policy ID (canonical)"><input className={inputCls} value={editing.policy_id} onChange={(e) => set("policy_id", e.target.value)} placeholder="e.g. RR-01" /></Field>
                <Field label="Title"><input className={inputCls} value={editing.title} onChange={(e) => set("title", e.target.value)} /></Field>
                <Field label="Category"><input className={inputCls} value={editing.category} onChange={(e) => set("category", e.target.value)} /></Field>
                <Field label="Version"><input className={inputCls} value={editing.version} onChange={(e) => set("version", e.target.value)} /></Field>
                <Field label="State">
                  <select className={inputCls} value={editing.state} onChange={(e) => set("state", e.target.value)}>
                    {STATES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Policy owner"><input className={inputCls} value={editing.owner} onChange={(e) => set("owner", e.target.value)} /></Field>
                <Field label="Author"><input className={inputCls} value={editing.author} onChange={(e) => set("author", e.target.value)} /></Field>
                <Field label="Approved by"><input className={inputCls} value={editing.approved_by} onChange={(e) => set("approved_by", e.target.value)} /></Field>
                <Field label="Approved date"><input type="date" className={inputCls} value={editing.approved_date} onChange={(e) => set("approved_date", e.target.value)} /></Field>
                <Field label="Effective date"><input type="date" className={inputCls} value={editing.effective_date} onChange={(e) => set("effective_date", e.target.value)} /></Field>
                <Field label="Review date"><input type="date" className={inputCls} value={editing.review_date} onChange={(e) => set("review_date", e.target.value)} /></Field>
                <Field label="Source reference"><input className={inputCls} value={editing.source_ref} onChange={(e) => set("source_ref", e.target.value)} /></Field>
                <Field label="Document file (private storage reference)"><input className={inputCls} value={editing.file_url} onChange={(e) => set("file_url", e.target.value)} /></Field>
                <Field label="Acknowledge by (staff due date)"><input type="date" className={inputCls} value={editing.acknowledge_by} onChange={(e) => set("acknowledge_by", e.target.value)} /></Field>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold">
                <input type="checkbox" checked={!!editing.required_for_staff} onChange={(e) => set("required_for_staff", e.target.checked)} />
                Required reading for staff
              </label>
              <Field label="Notes"><textarea className={`${inputCls} h-16 py-2`} value={editing.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
              <div className="flex gap-2">
                <Button size="sm" onClick={save} disabled={saving} className="rounded-xl font-bold text-xs gap-2">
                  {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Policy
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(null)} className="rounded-xl font-bold text-xs">Cancel</Button>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="bg-card border border-border rounded-2xl p-12 text-center text-sm text-muted-foreground italic">
              No policy records yet. Add the controlled versions you want staff to see.
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((r) => {
                const overdue = r.state !== "Superseded" && r.state !== "Withdrawn" && r.review_date && r.review_date < new Date().toISOString().slice(0, 10);
                return (
                  <div key={r.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-black text-primary">{r.policy_id} · v{r.version}</p>
                      <p className="font-bold text-sm truncate">{r.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {r.category || "Uncategorised"} · {r.approved_by ? `approved by ${r.approved_by} ${formatDate(r.approved_date) || ""}` : "not approved"}
                        {r.required_for_staff ? ` · ${ackCount(r)} acknowledged` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {overdue && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 flex items-center gap-1">
                          <AlertTriangle size={10} /> Review due
                        </span>
                      )}
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        r.state === "Published" ? "bg-emerald-100 text-emerald-700" :
                        r.state === "Approved" ? "bg-blue-100 text-blue-700" :
                        r.state === "Withdrawn" ? "bg-rose-100 text-rose-700" : "bg-secondary text-muted-foreground"
                      }`}>{r.state}</span>
                      {r.file_url && (
                        <Button size="sm" variant="outline" onClick={() => setViewing(r)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1"><ExternalLink size={11} /> Open</Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => openEdit(r)} className="rounded-xl text-xs font-bold h-7 px-2">Edit</Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="reconcile" className="mt-4">
          <ReconcilePanel records={records} />
        </TabsContent>
      </Tabs>

      <PolicyDocViewer record={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}