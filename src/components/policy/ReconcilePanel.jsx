import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Compares a pasted policy index (CSV "id,title" lines or a JSON array of {id,title})
 * against the controlled register. Preview only — nothing is written or replaced.
 */
export default function ReconcilePanel({ records }) {
  const [raw, setRaw] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const parse = (text) => {
    const t = text.trim();
    if (!t) return [];
    if (t.startsWith("[")) {
      const arr = JSON.parse(t);
      return arr.map((r) => ({
        id: String(r.id || r.policy_id || "").trim(),
        title: String(r.title || r.name || "").trim(),
      })).filter((r) => r.id);
    }
    return t.split(/\r?\n/).map((line) => {
      const parts = line.split(",").map((s) => s.trim().replace(/^"|"$/g, ""));
      return { id: parts[0], title: parts[1] || "" };
    }).filter((r) => r.id && r.id.toLowerCase() !== "id");
  };

  const run = () => {
    setError("");
    let index;
    try {
      index = parse(raw);
    } catch (e) {
      setError("Could not read the index — paste CSV lines (id,title) or a JSON array.");
      return;
    }
    if (index.length === 0) {
      setError("Nothing to compare — paste the index first.");
      return;
    }

    const byId = {};
    records.forEach((r) => {
      const key = (r.policy_id || "").toLowerCase();
      if (!key) return;
      byId[key] = byId[key] || [];
      byId[key].push(r);
    });

    const indexIds = new Set(index.map((i) => i.id.toLowerCase()));

    const unknown = index.filter((i) => !byId[i.id.toLowerCase()]);
    const missing = records.filter((r) => !indexIds.has((r.policy_id || "").toLowerCase()));
    const renamed = index.filter((i) => {
      const recs = byId[i.id.toLowerCase()];
      if (!recs || !i.title) return false;
      return !recs.some((r) => (r.title || "").trim().toLowerCase() === i.title.toLowerCase());
    });
    const duplicateActive = Object.entries(byId)
      .filter(([, recs]) => recs.filter((r) => r.state === "Published" || r.state === "Approved").length > 1)
      .map(([id]) => id);

    setResult({ count: index.length, unknown, missing, renamed, duplicateActive });
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
      <div>
        <h3 className="font-black text-sm">Reconcile against the 126-document index</h3>
        <p className="text-xs text-muted-foreground mt-1">
          Paste the hub index (CSV lines <code>id,title</code>, or a JSON array of {"{id,title}"}). Matching is by policy ID only —
          this is a preview, nothing is uploaded, renamed or overwritten.
        </p>
      </div>
      <textarea
        className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-xs h-28 font-mono"
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        placeholder={"RR-01,Participant Rights and Responsibilities Policy\nGV-01,Governance Policy"}
      />
      <div className="flex items-center gap-3">
        <Button size="sm" onClick={run} className="rounded-xl font-bold text-xs">Run Preview</Button>
        {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
      </div>

      {result && (
        <div className="space-y-3 pt-2">
          <p className="text-xs font-bold">
            Index contains {result.count} entries · compared by policy ID
          </p>

          <Section title="Unknown IDs (in the index, not in the register)" items={result.unknown.map((i) => `${i.id} — ${i.title}`)} />
          <Section title="In the register but not in the index" items={result.missing.map((r) => `${r.policy_id} — ${r.title} (${r.state})`)} />
          <Section title="Renamed titles (same ID, different title)" items={result.renamed.map((i) => `${i.id} — index says “${i.title}”`)} />
          <Section title="Duplicate active versions (one ID, more than one Approved/Published)" items={result.duplicateActive} />

          {result.unknown.length + result.missing.length + result.renamed.length + result.duplicateActive.length === 0 && (
            <p className="text-xs font-bold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 size={13} /> No differences found.
            </p>
          )}
          <p className="text-[11px] text-muted-foreground">
            A difference in count is not proof of a missing document — review each line manually before changing the register.
          </p>
        </div>
      )}
    </div>
  );
}

function Section({ title, items }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="text-[10px] font-black uppercase tracking-widest text-amber-700 flex items-center gap-1 mb-1">
        <AlertTriangle size={11} /> {title} ({items.length})
      </p>
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-2 max-h-40 overflow-y-auto">
        {items.map((t, i) => <p key={i} className="text-[11px] text-amber-900">{t}</p>)}
      </div>
    </div>
  );
}