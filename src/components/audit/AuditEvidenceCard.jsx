import { useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { openPrivateFile } from "@/utils/privateFile";

const STATUSES = ["Not Started", "In Progress", "Complete", "Verified"];
const TYPE_COLORS = {
  "Evidence Form": "bg-blue-100 text-blue-700",
  "Implementation Procedure": "bg-purple-100 text-purple-700",
  "Review Report": "bg-amber-100 text-amber-700",
  "Evidence Portfolio": "bg-emerald-100 text-emerald-700",
};

export default function AuditEvidenceCard({ code, title, items, onStatusChange }) {
  const [open, setOpen] = useState(false);
  const done = items.filter((i) => ["Complete", "Verified"].includes(i.status)).length;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-secondary/50">
        <div className="flex items-center gap-3 min-w-0">
          {open ? <ChevronDown size={16} className="shrink-0 text-muted-foreground" /> : <ChevronRight size={16} className="shrink-0 text-muted-foreground" />}
          <div className="min-w-0">
            <p className="font-black text-sm truncate"><span className="font-mono text-xs text-muted-foreground mr-2">{code}</span>{title}</p>
            <p className="text-[11px] text-muted-foreground">{items.length} document{items.length === 1 ? "" : "s"} · {done} complete</p>
          </div>
        </div>
        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${done === items.length ? "bg-emerald-100 text-emerald-700" : "bg-secondary text-muted-foreground"}`}>
          {done}/{items.length}
        </span>
      </button>

      {open && (
        <div className="border-t border-border divide-y divide-border">
          {items.map((it) => (
            <div key={it.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-xs truncate">
                  {it.item_code && <span className="font-mono text-[11px] text-muted-foreground mr-2">{it.item_code}</span>}
                  {it.title}
                </p>
                <span className={`inline-block mt-1 text-[10px] font-black px-2 py-0.5 rounded-full ${TYPE_COLORS[it.item_type] || "bg-secondary text-muted-foreground"}`}>{it.item_type}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Select value={it.status || "Not Started"} onValueChange={(v) => onStatusChange(it, v)}>
                  <SelectTrigger className="h-7 w-[125px] text-[11px] rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
                {it.file_url && (
                  <Button size="sm" variant="outline" onClick={() => openPrivateFile(it.file_url)} className="rounded-xl text-xs font-bold h-7 px-2 gap-1">
                    <ExternalLink size={11} /> Open
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}