import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Wallet, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatDate } from "@/lib/utils";

const money = (n) => `$${Number(n || 0).toLocaleString()}`;

function BudgetBar({ label, allocated, used }) {
  const pct = allocated > 0 ? Math.round((used / allocated) * 100) : 0;
  const over = allocated > 0 && used > allocated;
  return (
    <div>
      <div className="flex justify-between text-[11px] font-bold">
        <span>{label}</span>
        <span className={over ? "text-rose-600" : "text-muted-foreground"}>{money(used)} / {money(allocated)} · {pct}%</span>
      </div>
      <div className="h-2 rounded-full bg-secondary overflow-hidden mt-1">
        <div className={`h-full ${over ? "bg-rose-500" : pct > 85 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </div>
  );
}

export default function PlanManagement() {
  const [participants, setParticipants] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [planFilter, setPlanFilter] = useState("all");
  const [flagsOnly, setFlagsOnly] = useState(false);

  useEffect(() => {
    Promise.all([
      base44.entities.Participant.list(),
      base44.entities.ServiceAgreement.list("-created_date"),
    ]).then(([p, a]) => {
      setParticipants(p || []);
      setAgreements(a || []);
    }).finally(() => setLoading(false));
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);

  const rows = participants.map((p) => {
    const ags = agreements.filter((a) => (a.participant_name || "").toLowerCase() === (p.name || "").toLowerCase());
    const active = ags.find((a) => a.status === "Active" && (!a.end_date || a.end_date >= today));
    const latest = active || ags[0] || null;
    const flags = [];
    if (!active) flags.push("No active service agreement");
    if (p.next_plan_review && p.next_plan_review < today) flags.push("Plan review overdue");
    else if (p.next_plan_review && p.next_plan_review <= soon) flags.push("Plan review due soon");
    if (p.plan_type === "Plan Managed" && !(latest?.plan_manager_email || p.plan_coordinator_email)) flags.push("No plan manager contact");
    const coreOver = (p.core_budget || 0) > 0 && (p.used_core || 0) > p.core_budget;
    const capOver = (p.capacity_building_budget || 0) > 0 && (p.used_capacity || 0) > p.capacity_building_budget;
    if (coreOver || capOver) flags.push("Budget overspent");
    return { p, latest, active, flags };
  });

  const filtered = rows.filter((r) =>
    (planFilter === "all" || r.p.plan_type === planFilter) &&
    (!flagsOnly || r.flags.length > 0)
  );

  const summary = {
    total: participants.length,
    planManaged: participants.filter((p) => p.plan_type === "Plan Managed").length,
    reviewDue: rows.filter((r) => r.flags.some((f) => f.startsWith("Plan review"))).length,
    noAgreement: rows.filter((r) => !r.active).length,
    overspent: rows.filter((r) => r.flags.includes("Budget overspent")).length,
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 size={26} className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center"><Wallet size={20} className="text-primary" /></div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Plan Management</h2>
          <p className="text-muted-foreground text-sm">Plan status, budgets, plan manager contacts and agreement coverage</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Participants", value: summary.total },
          { label: "Plan Managed", value: summary.planManaged },
          { label: "Review due", value: summary.reviewDue },
          { label: "No active agreement", value: summary.noAgreement },
          { label: "Budget overspent", value: summary.overspent },
        ].map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-2xl p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
            <p className="text-2xl font-black mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select className="h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
          <option value="all">All plan types</option>
          {["Plan Managed", "Self Managed", "NDIA Managed"].map((t) => <option key={t}>{t}</option>)}
        </select>
        <label className="flex items-center gap-2 text-xs font-bold">
          <input type="checkbox" checked={flagsOnly} onChange={(e) => setFlagsOnly(e.target.checked)} /> Needs attention only
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-10 text-center text-sm text-muted-foreground italic">No participants match.</div>
      ) : (
        <div className="space-y-2">
          {filtered.map(({ p, latest, active, flags }) => (
            <div key={p.id} className="bg-card border border-border rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-black">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {p.plan_type || "No plan type"}
                    {latest?.plan_manager_name || p.plan_coordinator_name ? ` · plan manager: ${latest?.plan_manager_name || p.plan_coordinator_name}` : " · no plan manager"}
                    {latest?.plan_manager_email || p.plan_coordinator_email ? ` (${latest?.plan_manager_email || p.plan_coordinator_email})` : ""}
                    {" · "}next review {formatDate(p.next_plan_review) || "not set"}
                  </p>
                </div>
                <div className="text-right">
                  {active
                    ? <p className="text-[11px] font-bold text-emerald-700">Agreement active until {formatDate(active.end_date) || "open"}</p>
                    : <p className="text-[11px] font-bold text-rose-700">No active agreement</p>}
                  {latest?.agreement_number && <p className="text-[10px] text-muted-foreground">Agreement {latest.agreement_number}</p>}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <BudgetBar label="Core" allocated={p.core_budget} used={p.used_core} />
                <BudgetBar label="Capacity Building" allocated={p.capacity_building_budget} used={p.used_capacity} />
                <BudgetBar label="Capital" allocated={p.capital_budget} used={p.used_capital} />
              </div>

              {flags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {flags.map((f) => (
                    <span key={f} className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                      <AlertTriangle size={10} /> {f}
                    </span>
                  ))}
                </div>
              )}
              {flags.length === 0 && (
                <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1"><CheckCircle2 size={12} /> Plan and agreement in order</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}