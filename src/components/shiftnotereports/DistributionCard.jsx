// Horizontal bar list for a distribution (outcome, engagement, progress, incidents)
export default function DistributionCard({ title, rows, accent = "bg-primary" }) {
  const total = rows.reduce((a, r) => a + r.count, 0);
  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <h3 className="font-black text-sm mb-3">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">No data yet</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => {
            const pct = total ? Math.round((r.count / total) * 100) : 0;
            return (
              <div key={r.name}>
                <div className="flex justify-between text-[11px] mb-1 gap-2">
                  <span className="font-semibold text-foreground truncate">{r.name}</span>
                  <span className="text-muted-foreground shrink-0 font-bold">{r.count} · {pct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                  <div className={`h-full rounded-full ${accent}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}