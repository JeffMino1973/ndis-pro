import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { ShieldCheck, Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import AuditEvidenceCard from "@/components/audit/AuditEvidenceCard";

export default function AuditEvidence() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = async () => {
    const list = await base44.entities.AuditEvidence.list("-created_date");
    setItems(list || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const setStatus = async (item, status) => {
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, status } : i)));
    await base44.entities.AuditEvidence.update(item.id, { status });
  };

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = items.filter((i) =>
      !q || `${i.finding_code} ${i.finding_title} ${i.item_code} ${i.title}`.toLowerCase().includes(q)
    );
    const map = new Map();
    filtered.forEach((i) => {
      const key = i.finding_code || "Other";
      if (!map.has(key)) map.set(key, { code: key, title: i.finding_title || "", items: [] });
      map.get(key).items.push(i);
    });
    return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [items, search]);

  const totalDone = items.filter((i) => ["Complete", "Verified"].includes(i.status)).length;

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-black flex items-center gap-2"><ShieldCheck className="text-primary" /> Audit Evidence</h1>
          <p className="text-sm text-muted-foreground">Audit remediation evidence forms and implementation procedures · {totalDone}/{items.length} complete</p>
        </div>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by finding, code or document..." className="pl-9 rounded-xl" />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground"><Loader2 className="animate-spin" /></div>
      ) : groups.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-16">No audit evidence documents found.</p>
      ) : (
        <div className="space-y-2">
          {groups.map((g) => (
            <AuditEvidenceCard key={g.code} code={g.code} title={g.title} items={g.items} onStatusChange={setStatus} />
          ))}
        </div>
      )}
    </div>
  );
}