import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { MessageSquareHeart, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { logAudit } from "@/utils/auditLog";
import { formatDate } from "@/lib/utils";

const STATUS_COLORS = {
  New: "bg-blue-100 text-blue-700",
  Reviewed: "bg-amber-100 text-amber-700",
  Actioned: "bg-emerald-100 text-emerald-700",
  Archived: "bg-secondary text-muted-foreground",
};
const TYPE_COLORS = {
  Compliment: "bg-emerald-100 text-emerald-700",
  Suggestion: "bg-blue-100 text-blue-700",
  Complaint: "bg-rose-100 text-rose-700",
  Concern: "bg-amber-100 text-amber-700",
};

export default function FeedbackRegister() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [action, setAction] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const rows = await base44.entities.Feedback.list("-submitted_at");
    setItems(rows || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const open = (item) => { setSelected(item); setAction(item.action_taken || ""); };

  const updateStatus = async (status) => {
    if (!selected) return;
    setSaving(true);
    const me = await base44.auth.me();
    const payload = {
      status,
      action_taken: action.trim(),
      reviewed_by: me?.email || "",
      reviewed_at: new Date().toISOString(),
    };
    await base44.entities.Feedback.update(selected.id, payload);
    await logAudit("update", "Feedback", selected.id, selected.feedback_type, `Feedback marked ${status}`);
    await load();
    setSaving(false);
    setSelected(null);
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  const filtered = items.filter((i) => {
    const s = search.toLowerCase();
    const match = !s || (i.message || "").toLowerCase().includes(s) || (i.name || "").toLowerCase().includes(s);
    return match && (filter === "all" || i.status === filter);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><MessageSquareHeart size={20} className="text-primary" /></div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Feedback Register</h2>
          <p className="text-muted-foreground text-sm">Compliments, suggestions, complaints and concerns from the public feedback form</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search feedback..." className="pl-9" />
        </div>
        <select className="h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All statuses</option>
          {["New", "Reviewed", "Actioned", "Archived"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <p className="text-xs text-muted-foreground">{filtered.length} item(s)</p>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">No feedback yet.</div>
      ) : (
        <div className="space-y-2">
          {filtered.map((i) => (
            <button key={i.id} onClick={() => open(i)} className="w-full text-left bg-card border border-border hover:border-primary/40 rounded-xl p-4 transition">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${TYPE_COLORS[i.feedback_type] || ""}`}>{i.feedback_type}</span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${STATUS_COLORS[i.status] || ""}`}>{i.status}</span>
                <span className="text-[10px] text-muted-foreground">{i.source} · {formatDate((i.submitted_at || "").slice(0, 10))}</span>
              </div>
              <p className="text-sm line-clamp-2">{i.message}</p>
              {i.name && <p className="text-[11px] text-muted-foreground mt-1">{i.name}{i.email ? ` · ${i.email}` : ""}</p>}
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-card rounded-2xl border border-border max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div>
              <p className="text-xs font-black text-muted-foreground uppercase tracking-widest">Feedback detail</p>
              <p className="font-black text-lg mt-1">{selected.feedback_type} · {selected.source}</p>
              <p className="text-[11px] text-muted-foreground">{formatDate((selected.submitted_at || "").slice(0, 10))}</p>
            </div>
            <p className="text-sm whitespace-pre-wrap">{selected.message}</p>
            {(selected.name || selected.email || selected.phone) && (
              <div className="bg-secondary rounded-xl p-3 text-xs space-y-1">
                {selected.name && <p><span className="font-bold">Name:</span> {selected.name}</p>}
                {selected.email && <p><span className="font-bold">Email:</span> {selected.email}</p>}
                {selected.phone && <p><span className="font-bold">Phone:</span> {selected.phone}</p>}
              </div>
            )}
            <div>
              <label className="text-[11px] font-bold text-muted-foreground">Action taken</label>
              <Input value={action} onChange={(e) => setAction(e.target.value)} placeholder="What was done about this feedback?" className="mt-1" />
            </div>
            <div className="flex flex-wrap gap-2">
              {["Reviewed", "Actioned", "Archived"].map((s) => (
                <Button key={s} size="sm" onClick={() => updateStatus(s)} disabled={saving} className="rounded-xl text-xs font-bold">{s}</Button>
              ))}
              <Button size="sm" variant="outline" onClick={() => setSelected(null)} className="rounded-xl text-xs font-bold">Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}