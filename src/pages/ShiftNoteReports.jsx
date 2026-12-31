import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { BarChart3, RefreshCw, Loader2, ClipboardList, CheckCircle2, Clock, TrendingUp, AlertTriangle, Printer, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SHIFT_NOTE_TEMPLATES } from "@/utils/shiftNoteTemplates";
import { parseShiftNoteRecords, buildShiftNoteReport } from "@/utils/shiftNoteReportData";
import TrendChart from "@/components/shiftnotereports/TrendChart";
import SimpleBarChart from "@/components/shiftnotereports/SimpleBarChart";
import DistributionCard from "@/components/shiftnotereports/DistributionCard";
import { formatDate } from "@/lib/utils";
import { buildShiftNoteReportHTML, exportShiftNoteRecordsCSV } from "@/utils/shiftNoteReportExport";

async function loadAllRecords() {
  let items = [];
  let cursor = null;
  for (let i = 0; i < 10; i++) {
    const page = await base44.entities.ShiftNoteRecord.filter(
      {},
      { sort: "-shift_date", limit: 500, ...(cursor ? { cursor } : {}) }
    );
    const rows = Array.isArray(page) ? page : page.items || [];
    items = items.concat(rows);
    if (Array.isArray(page) || !page.has_more || !page.next_cursor) break;
    cursor = page.next_cursor;
  }
  return items;
}

const STAT_STYLES = {
  primary: "bg-primary/10 text-primary",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  rose: "bg-rose-50 text-rose-600",
};

function Stat({ icon: Icon, label, value, sub, color = "primary" }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${STAT_STYLES[color]}`}>
        <Icon size={17} />
      </div>
      <p className="text-2xl font-black leading-none">{value}</p>
      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mt-1.5">{label}</p>
      {sub && <p className="text-[11px] text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

const STATUS_BADGE = {
  final: "bg-emerald-100 text-emerald-700",
  draft: "bg-slate-100 text-slate-600",
  void: "bg-rose-100 text-rose-700",
};
const STATUS_LABEL = { final: "Finalised", draft: "Draft", void: "Voided" };

export default function ShiftNoteReports() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workbookFilter, setWorkbookFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    const rows = await loadAllRecords();
    setRecords(parseShiftNoteRecords(rows));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => records.filter((r) => {
    if (workbookFilter !== "all" && r.template !== workbookFilter) return false;
    if (statusFilter !== "all" && (r.status || "draft") !== statusFilter) return false;
    return true;
  }), [records, workbookFilter, statusFilter]);

  const report = useMemo(() => buildShiftNoteReport(filtered), [filtered]);

  const handlePrint = () => {
    const html = buildShiftNoteReportHTML(report, {
      workbook: workbookFilter === "all"
        ? "All workbooks"
        : SHIFT_NOTE_TEMPLATES.find((t) => t.workbookKey === workbookFilter)?.label,
      status: statusFilter === "all" ? "All statuses" : STATUS_LABEL[statusFilter] || statusFilter,
    });
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(html);
    w.document.close();
  };

  const handleExport = () => exportShiftNoteRecordsCSV(filtered);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary/10 flex items-center justify-center">
            <BarChart3 size={22} className="text-primary" />
          </div>
          <div>
            <h2 className="text-2xl font-black tracking-tight">Shift Note Reports</h2>
            <p className="text-sm text-muted-foreground">Trends from saved 2027 shift note workbooks</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={handleExport}
            className="gap-2 rounded-xl"
            disabled={loading || filtered.length === 0}
          >
            <Download size={15} /> Export CSV
          </Button>
          <Button
            onClick={handlePrint}
            className="gap-2 rounded-xl font-bold"
            disabled={loading || filtered.length === 0}
          >
            <Printer size={15} /> Print / PDF
          </Button>
          <Button variant="outline" onClick={load} className="gap-2 rounded-xl" disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select value={workbookFilter} onValueChange={setWorkbookFilter}>
          <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All workbooks</SelectItem>
            {SHIFT_NOTE_TEMPLATES.map((t) => (
              <SelectItem key={t.workbookKey} value={t.workbookKey}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="final">Finalised</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="void">Voided</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 size={28} className="animate-spin text-muted-foreground" />
        </div>
      ) : records.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground bg-card border border-border rounded-2xl">
          <ClipboardList size={40} className="mx-auto mb-3 text-muted-foreground/50" />
          <p className="font-bold text-sm">No shift note records saved yet</p>
          <p className="text-xs mt-1">Records are saved automatically when shift note workbooks are completed.</p>
        </div>
      ) : (
        <>
          {/* Summary */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <Stat icon={ClipboardList} label="Records" value={report.total} sub={`${report.statusCounts.final} finalised · ${report.statusCounts.draft} draft`} />
            <Stat icon={CheckCircle2} label="Shifts delivered" value={report.delivered} sub="Completed or partially completed" color="emerald" />
            <Stat icon={Clock} label="Support hours" value={report.totalHours} sub="Recorded start–finish" />
            <Stat icon={TrendingUp} label="Independent skills" value={`${report.independentPct}%`} sub={`${report.independent} of ${report.assessed} assessed`} color="emerald" />
            <Stat icon={BarChart3} label="Skills assessed" value={report.assessed} sub="Across all workbooks" />
            <Stat icon={AlertTriangle} label="Concerns reported" value={report.concerns} sub="Incidents or concerns recorded" color={report.concerns > 0 ? "amber" : "primary"} />
          </div>

          {/* Monthly trend */}
          <TrendChart monthly={report.monthly} />

          {/* Breakdown charts */}
          <div className="grid lg:grid-cols-2 gap-4">
            <SimpleBarChart title="Records by workbook" data={report.byWorkbook} />
            <SimpleBarChart title="Records by worker" data={report.byWorker} color="#10b981" />
          </div>

          {/* Distributions */}
          <div className="grid md:grid-cols-2 gap-4">
            <DistributionCard title="Outcome" rows={report.outcomes} accent="bg-emerald-500" />
            <DistributionCard title="Participant engagement" rows={report.engagement} accent="bg-primary" />
            <DistributionCard title="Progress" rows={report.progress} accent="bg-sky-500" />
            <DistributionCard title="Incidents & concerns" rows={report.incidents} accent="bg-amber-500" />
          </div>

          {/* Skills */}
          <div className="bg-card border border-border rounded-2xl p-5">
            <h3 className="font-black text-sm mb-1">Skill independence</h3>
            <p className="text-[11px] text-muted-foreground mb-4">How often each skill was performed independently (all assessed observations)</p>
            {report.skills.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No skill observations recorded yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                    <tr className="border-b border-border">
                      <th className="text-left py-2 pr-3">Skill</th>
                      <th className="text-right py-2 px-3">Assessed</th>
                      <th className="text-right py-2 px-3">Independent</th>
                      <th className="text-left py-2 pl-3 w-40">Independent %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.skills.slice(0, 15).map((s) => (
                      <tr key={s.key}>
                        <td className="py-2 pr-3 font-semibold text-xs">{s.label}</td>
                        <td className="py-2 px-3 text-right text-xs">{s.assessed}</td>
                        <td className="py-2 px-3 text-right text-xs">{s.independent}</td>
                        <td className="py-2 pl-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 rounded-full bg-secondary overflow-hidden">
                              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${s.pct}%` }} />
                            </div>
                            <span className="text-[11px] font-bold w-9 text-right">{s.pct}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent records */}
          <div className="bg-card border border-border rounded-2xl p-5">
            <h3 className="font-black text-sm mb-4">Recent records</h3>
            {report.recent.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No records for this selection</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                    <tr className="border-b border-border">
                      <th className="text-left py-2 pr-3">Date</th>
                      <th className="text-left py-2 px-3">Workbook</th>
                      <th className="text-left py-2 px-3">Worker</th>
                      <th className="text-left py-2 px-3">Status</th>
                      <th className="text-left py-2 px-3">Outcome</th>
                      <th className="text-right py-2 pl-3">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.recent.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 pr-3 text-xs whitespace-nowrap">{formatDate(r.date) || "—"}</td>
                        <td className="py-2 px-3 text-xs font-semibold">{r.workbook}</td>
                        <td className="py-2 px-3 text-xs">{r.worker}</td>
                        <td className="py-2 px-3">
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${STATUS_BADGE[r.status] || STATUS_BADGE.draft}`}>
                            {STATUS_LABEL[r.status] || r.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-xs">{r.outcome}</td>
                        <td className="py-2 pl-3 text-right text-xs">{r.hours}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}