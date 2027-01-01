import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, CheckCircle2, ExternalLink, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import PolicyDocViewer from "@/components/policy/PolicyDocViewer";

export default function StaffPolicies({ user }) {
  const [policies, setPolicies] = useState([]);
  const [acks, setAcks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [viewing, setViewing] = useState(null);

  const load = async () => {
    const me = user || await base44.auth.me();
    const [p, a] = await Promise.all([
      base44.entities.PolicyRegister.filter({ state: "Published" }),
      base44.entities.PolicyAcknowledgement.filter({ user_email: me?.email }),
    ]);
    setPolicies(p || []);
    setAcks(a || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const acknowledged = (p) => acks.some((a) => a.policy_id === p.policy_id && a.policy_version === p.version);

  const acknowledge = async (p) => {
    setBusy(p.id);
    const me = user || await base44.auth.me();
    await base44.entities.PolicyAcknowledgement.create({
      policy_id: p.policy_id,
      policy_title: p.title,
      policy_version: p.version,
      user_email: me?.email || "",
      user_name: me?.full_name || "",
      acknowledged_at: new Date().toISOString(),
      due_date: p.acknowledge_by || "",
    });
    await load();
    setBusy(null);
  };

  if (loading) return <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-muted-foreground" /></div>;

  const required = policies.filter((p) => p.required_for_staff);
  const optional = policies.filter((p) => !p.required_for_staff);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        Only approved, published versions appear here. If a policy is updated to a new version, it must be acknowledged again.
      </p>

      {required.length === 0 && optional.length === 0 && (
        <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">
          No published policies yet.
        </div>
      )}

      {required.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Required reading</p>
          {required.map((p) => {
            const done = acknowledged(p);
            const overdue = !done && p.acknowledge_by && p.acknowledge_by < today;
            return (
              <div key={p.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-black text-primary">{p.policy_id} · v{p.version}</p>
                  <p className="font-bold text-sm truncate">{p.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Effective {formatDate(p.effective_date) || "—"}
                    {p.acknowledge_by ? ` · acknowledge by ${formatDate(p.acknowledge_by)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {overdue && (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 flex items-center gap-1">
                      <AlertTriangle size={10} /> Overdue
                    </span>
                  )}
                  {p.file_url && (
                    <Button size="sm" variant="outline" onClick={() => setViewing(p)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1"><ExternalLink size={11} /> Read</Button>
                  )}
                  {done ? (
                    <span className="text-[10px] font-black text-emerald-600 flex items-center gap-1"><CheckCircle2 size={12} /> Acknowledged</span>
                  ) : (
                    <Button size="sm" onClick={() => acknowledge(p)} disabled={busy === p.id} className="rounded-xl text-xs font-bold h-7 px-2">
                      {busy === p.id ? <Loader2 size={11} className="animate-spin" /> : "I've read this"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {optional.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Other published policies</p>
          {optional.map((p) => {
            const done = acknowledged(p);
            return (
              <div key={p.id} className="bg-card border border-border rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-xs truncate">{p.policy_id} · {p.title} (v{p.version})</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {p.file_url && (
                    <Button size="sm" variant="outline" onClick={() => setViewing(p)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1"><ExternalLink size={11} /> Read</Button>
                  )}
                  {done ? (
                    <span className="text-[10px] font-black text-emerald-600 flex items-center gap-1"><CheckCircle2 size={12} /> Acknowledged</span>
                  ) : (
                    <Button size="sm" onClick={() => acknowledge(p)} disabled={busy === p.id} className="rounded-xl text-xs font-bold h-7 px-2">
                      {busy === p.id ? <Loader2 size={11} className="animate-spin" /> : "I've read this"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PolicyDocViewer record={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}