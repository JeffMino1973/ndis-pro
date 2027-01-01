import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Shield, Search, Loader2, Trash2, Eye, FilePlus, FileEdit, Download, CheckCircle2, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { format } from "date-fns";
import PrivacyBreachRegister from "@/components/privacy/PrivacyBreachRegister";

const ACTION_ICONS = {
  create: <FilePlus size={13} className="text-emerald-500" />,
  update: <FileEdit size={13} className="text-amber-500" />,
  delete: <Trash2 size={13} className="text-rose-500" />,
  view: <Eye size={13} className="text-blue-500" />,
  export: <Download size={13} className="text-purple-500" />,
};

const ACTION_COLORS = {
  create: "bg-emerald-50 text-emerald-700 border-emerald-200",
  update: "bg-amber-50 text-amber-700 border-amber-200",
  delete: "bg-rose-50 text-rose-700 border-rose-200",
  view: "bg-blue-50 text-blue-700 border-blue-200",
  export: "bg-purple-50 text-purple-700 border-purple-200",
};

const CATEGORIES = [
  "record_change",
  "access_denied",
  "role_change",
  "assignment_change",
  "approval",
  "export",
  "policy_change",
  "security_config",
  "other",
];

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterAction, setFilterAction] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterResult, setFilterResult] = useState("all");
  const [onlyUnreviewed, setOnlyUnreviewed] = useState(false);

  const load = async () => {
    const data = await base44.entities.AuditLog.list("-created_date", 200);
    setLogs(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const markReviewed = async (log) => {
    const me = await base44.auth.me();
    const today = new Date().toISOString().slice(0, 10);
    await base44.entities.AuditLog.update(log.id, {
      reviewed: true,
      reviewed_by: me?.email || "",
      reviewed_date: today,
    });
    setLogs((prev) => prev.map((l) => (l.id === log.id ? { ...l, reviewed: true, reviewed_by: me?.email || "", reviewed_date: today } : l)));
  };

  const entityTypes = [...new Set(logs.map(l => l.entity_type))].filter(Boolean);
  const unreviewedCount = logs.filter(l => !l.reviewed).length;

  const filtered = logs.filter(l => {
    const matchSearch = !search ||
      l.entity_name?.toLowerCase().includes(search.toLowerCase()) ||
      l.performed_by?.toLowerCase().includes(search.toLowerCase()) ||
      l.performed_by_name?.toLowerCase().includes(search.toLowerCase()) ||
      l.details?.toLowerCase().includes(search.toLowerCase());
    const matchAction = filterAction === "all" || l.action === filterAction;
    const matchType = filterType === "all" || l.entity_type === filterType;
    const matchCategory = filterCategory === "all" || (l.event_category || "record_change") === filterCategory;
    const matchResult = filterResult === "all" || (l.result || "allowed") === filterResult;
    const matchReviewed = !onlyUnreviewed || !l.reviewed;
    return matchSearch && matchAction && matchType && matchCategory && matchResult && matchReviewed;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center">
          <Shield size={20} className="text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Security Log</h2>
          <p className="text-muted-foreground text-sm">Append-only record of activity, refused access and privacy cases</p>
        </div>
      </div>

      <Tabs defaultValue="events">
        <TabsList className="rounded-xl">
          <TabsTrigger value="events" className="rounded-lg gap-1">
            <Shield size={13} /> Security Events
            {unreviewedCount > 0 && (
              <span className="ml-1 text-[10px] font-black bg-amber-100 text-amber-700 px-1.5 rounded-full">{unreviewedCount}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="breaches" className="rounded-lg gap-1">
            <AlertTriangle size={13} /> Privacy Breaches
          </TabsTrigger>
        </TabsList>

        <TabsContent value="events" className="mt-4 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
            <div className="relative flex-1 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by name, user, or details..."
                className="pl-9"
              />
            </div>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-48"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c.replace(/_/g, " ")}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterResult} onValueChange={setFilterResult}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Result" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Results</SelectItem>
                <SelectItem value="allowed">Allowed</SelectItem>
                <SelectItem value="denied">Denied</SelectItem>
                <SelectItem value="failure">Failure</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterAction} onValueChange={setFilterAction}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Action" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="create">Create</SelectItem>
                <SelectItem value="update">Update</SelectItem>
                <SelectItem value="delete">Delete</SelectItem>
                <SelectItem value="view">View</SelectItem>
                <SelectItem value="export">Export</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Record Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {entityTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant={onlyUnreviewed ? "default" : "outline"}
              onClick={() => setOnlyUnreviewed(v => !v)}
              className="rounded-xl font-bold text-xs gap-1"
            >
              <AlertTriangle size={12} /> Unreviewed only
            </Button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={28} className="animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-card border border-border rounded-3xl p-16 text-center text-muted-foreground">
              <Shield size={32} className="mx-auto mb-3 opacity-30" />
              <p className="font-bold">No security events yet</p>
              <p className="text-sm">Activity will appear here as staff use the system.</p>
            </div>
          ) : (
            <div className="bg-card border border-border rounded-3xl overflow-hidden">
              <div className="px-5 py-3 border-b border-border bg-secondary/30 grid grid-cols-[110px_120px_1fr_150px_150px] gap-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                <span>Category / Result</span>
                <span>Object</span>
                <span>Details</span>
                <span>Who / When</span>
                <span>Review</span>
              </div>
              <div className="divide-y divide-border">
                {filtered.map(log => (
                  <div key={log.id} className="grid grid-cols-[110px_120px_1fr_150px_150px] gap-3 px-5 py-3 hover:bg-secondary/20 items-start text-sm">
                    <div className="space-y-1">
                      <span className="block text-[10px] font-black uppercase tracking-wide text-muted-foreground">
                        {(log.event_category || "record_change").replace(/_/g, " ")}
                      </span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border ${
                        (log.result || "allowed") === "denied" || log.result === "failure"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : ACTION_COLORS[log.action] || "bg-slate-50 text-slate-600 border-slate-200"
                      }`}>
                        {ACTION_ICONS[log.action]}
                        {log.result || "allowed"}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground">{log.entity_type}</p>
                      <p className="text-xs font-bold truncate">{log.entity_name || log.entity_id || "—"}</p>
                    </div>
                    <p className="text-xs text-muted-foreground">{log.details || "—"}</p>
                    <div>
                      <p className="text-xs font-bold truncate">{log.performed_by_name || log.performed_by || "Unknown"}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {log.created_date ? format(new Date(log.created_date), "dd/MM/yyyy HH:mm") : "—"}
                      </p>
                    </div>
                    <div>
                      {log.reviewed ? (
                        <p className="text-[10px] font-bold text-emerald-600">Reviewed {log.reviewed_date ? format(new Date(log.reviewed_date), "dd/MM/yyyy") : ""}</p>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => markReviewed(log)} className="rounded-lg text-[10px] font-bold gap-1 h-7 px-2">
                          <CheckCircle2 size={11} /> Mark reviewed
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-5 py-3 bg-secondary/30 border-t border-border text-[10px] text-muted-foreground font-black">
                Showing {filtered.length} of {logs.length} events
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="breaches" className="mt-4">
          <PrivacyBreachRegister />
        </TabsContent>
      </Tabs>
    </div>
  );
}