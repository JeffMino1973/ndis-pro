// Printable HTML report and CSV export for the Shift Note Reports page.
import { SHIFT_NOTE_TEMPLATES } from "@/utils/shiftNoteTemplates";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmtDate = (d) => {
  if (!d || !/^\d{4}-\d{2}-\d{2}/.test(d)) return d || "—";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
};

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

const PROMPT_ASSESSED = [
  "Independent (required supervision maintained)",
  "Visual / gesture cue",
  "Brief verbal prompt",
  "Repeated verbal prompts",
  "Demonstration / modelling",
  "Direct assistance",
];
const PROMPT_INDEPENDENT = PROMPT_ASSESSED[0];

// One row per saved workbook record, including skill observation counts
export function exportShiftNoteRecordsCSV(records) {
  const header = [
    "Shift Date", "Workbook", "Worker", "Status", "Start", "Finish", "Hours",
    "Outcome", "Engagement", "Progress", "Incident",
    "Skills Assessed", "Skills Independent", "Skill Observations",
  ];
  const workbookLabel = (key) =>
    SHIFT_NOTE_TEMPLATES.find((t) => t.workbookKey === key)?.label || key || "";
  const hoursOf = (r) => {
    const toMin = (s) => {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s || "")) return null;
      return Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
    };
    const a = toMin(r.start);
    const b = toMin(r.end);
    return a != null && b != null && b >= a ? Math.round(((b - a) / 60) * 10) / 10 : "";
  };
  const rows = (records || []).map((r) => {
    const skills = r.skills || {};
    let assessed = 0;
    let independent = 0;
    const obs = [];
    for (const [k, v] of Object.entries(skills)) {
      if (!PROMPT_ASSESSED.includes(v)) continue;
      assessed++;
      if (v === PROMPT_INDEPENDENT) independent++;
      obs.push(`${k}: ${v}`);
    }
    return [
      r.date || "",
      workbookLabel(r.template),
      r.worker || "",
      r.status || "draft",
      r.start || "",
      r.end || "",
      hoursOf(r),
      r.outcome || "",
      r.engagement || "",
      r.progress || "",
      r.incident || "",
      assessed,
      independent,
      obs.join(" | "),
    ].map(csvCell).join(",");
  });

  const csv = [header.map(csvCell).join(","), ...rows].join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `shift-note-records-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function distRows(rows) {
  const total = rows.reduce((a, r) => a + r.count, 0);
  if (!rows.length) return `<tr><td colspan="3" style="text-align:center;color:#94a3b8;font-style:italic">No data</td></tr>`;
  return rows
    .map((r) => `<tr><td>${esc(r.name)}</td><td style="text-align:right">${r.count}</td><td style="text-align:right">${total ? Math.round((r.count / total) * 100) : 0}%</td></tr>`)
    .join("");
}

// Full standalone HTML document for printing / saving as PDF
export function buildShiftNoteReportHTML(report, filters = {}) {
  const generated = new Date().toLocaleString("en-AU");

  const monthlyRows = report.monthly.length
    ? report.monthly
        .map(
          (m) => `<tr>
            <td>${esc(m.label)}</td>
            <td style="text-align:right">${m.records}</td>
            <td style="text-align:right">${m.delivered}</td>
            <td style="text-align:right">${m.hours}</td>
            <td style="text-align:right">${m.assessed}</td>
            <td style="text-align:right">${m.independentPct == null ? "—" : m.independentPct + "%"}</td>
            <td style="text-align:right">${m.concerns}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="7" style="text-align:center;color:#94a3b8;font-style:italic">No data</td></tr>`;

  const skillRows = report.skills.length
    ? report.skills
        .map(
          (s) => `<tr>
            <td>${esc(s.label)}</td>
            <td style="text-align:right">${s.assessed}</td>
            <td style="text-align:right">${s.independent}</td>
            <td style="text-align:right">${s.pct}%</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="4" style="text-align:center;color:#94a3b8;font-style:italic">No data</td></tr>`;

  const recentRows = report.recent.length
    ? report.recent
        .map(
          (r) => `<tr>
            <td>${esc(fmtDate(r.date))}</td>
            <td>${esc(r.workbook)}</td>
            <td>${esc(r.worker)}</td>
            <td>${esc({ final: "Finalised", draft: "Draft", void: "Voided" }[r.status] || r.status)}</td>
            <td>${esc(r.outcome)}</td>
            <td style="text-align:right">${r.hours}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="6" style="text-align:center;color:#94a3b8;font-style:italic">No data</td></tr>`;

  return `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<title>Shift Note Report</title>
<style>
  @media print { @page { size: A4 portrait; margin: 12mm; } body { margin: 0; } .no-print { display: none !important; } }
  body { font-family: Arial, sans-serif; color: #1e293b; max-width: 860px; margin: 0 auto; padding: 28px; font-size: 11px; }
  h1 { color: #1e3a5f; font-size: 18px; border-bottom: 3px solid #1e3a5f; padding-bottom: 6px; margin-bottom: 6px; }
  h2 { color: #1e3a5f; font-size: 11px; margin-top: 16px; margin-bottom: 6px; text-transform: uppercase; letter-spacing: .06em; border-left: 4px solid #1e3a5f; padding-left: 8px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  th { background: #1e3a5f; color: white; padding: 6px 8px; text-align: left; font-size: 10px; }
  td { padding: 5px 8px; border-bottom: 1px solid #e2e8f0; font-size: 10px; }
  tr:nth-child(even) td { background: #f8fafc; }
  .meta { font-size: 11px; color: #475569; margin-bottom: 10px; }
  .summary { background: #f0f9ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 10px 14px; margin: 10px 0; display: flex; gap: 24px; flex-wrap: wrap; }
  .summary div { font-size: 11px; }
  .summary b { display: block; font-size: 16px; color: #1e3a5f; }
  .grid { display: flex; gap: 14px; flex-wrap: wrap; }
  .grid > div { flex: 1; min-width: 240px; }
  .footer { margin-top: 20px; padding-top: 8px; border-top: 1px solid #e2e8f0; font-size: 9px; color: #94a3b8; }
  .print-btn { position: fixed; top: 16px; right: 16px; padding: 8px 16px; background: #1e3a5f; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 700; font-size: 12px; }
</style></head><body>
<button class="print-btn no-print" onclick="window.print()">🖨 Print / PDF</button>
<h1>Shift Note Report</h1>
<p class="meta"><strong>Workbook:</strong> ${esc(filters.workbook || "All workbooks")} &nbsp;|&nbsp; <strong>Status:</strong> ${esc(filters.status || "All statuses")} &nbsp;|&nbsp; <strong>Generated:</strong> ${esc(generated)}</p>
<div class="summary">
  <div><b>${report.total}</b>Records</div>
  <div><b>${report.statusCounts.final}</b>Finalised</div>
  <div><b>${report.delivered}</b>Shifts delivered</div>
  <div><b>${report.totalHours}</b>Support hours</div>
  <div><b>${report.independentPct}%</b>Independent skills</div>
  <div><b>${report.assessed}</b>Skills assessed</div>
  <div><b>${report.concerns}</b>Concerns reported</div>
</div>

<h2>Monthly trend</h2>
<table>
  <thead><tr><th>Month</th><th style="text-align:right">Records</th><th style="text-align:right">Delivered</th><th style="text-align:right">Hours</th><th style="text-align:right">Skills assessed</th><th style="text-align:right">Independent %</th><th style="text-align:right">Concerns</th></tr></thead>
  <tbody>${monthlyRows}</tbody>
</table>

<h2>Breakdowns</h2>
<div class="grid">
  <div>
    <table><thead><tr><th>Outcome</th><th style="text-align:right">Count</th><th style="text-align:right">%</th></tr></thead><tbody>${distRows(report.outcomes)}</tbody></table>
  </div>
  <div>
    <table><thead><tr><th>Engagement</th><th style="text-align:right">Count</th><th style="text-align:right">%</th></tr></thead><tbody>${distRows(report.engagement)}</tbody></table>
  </div>
</div>
<div class="grid">
  <div>
    <table><thead><tr><th>Progress</th><th style="text-align:right">Count</th><th style="text-align:right">%</th></tr></thead><tbody>${distRows(report.progress)}</tbody></table>
  </div>
  <div>
    <table><thead><tr><th>Incidents &amp; concerns</th><th style="text-align:right">Count</th><th style="text-align:right">%</th></tr></thead><tbody>${distRows(report.incidents)}</tbody></table>
  </div>
</div>

<h2>Records by workbook</h2>
<table>
  <thead><tr><th>Workbook</th><th style="text-align:right">Records</th></tr></thead>
  <tbody>${report.byWorkbook.length ? report.byWorkbook.map((r) => `<tr><td>${esc(r.name)}</td><td style="text-align:right">${r.count}</td></tr>`).join("") : `<tr><td colspan="2" style="text-align:center;color:#94a3b8;font-style:italic">No data</td></tr>`}</tbody>
</table>

<h2>Records by worker</h2>
<table>
  <thead><tr><th>Worker</th><th style="text-align:right">Records</th></tr></thead>
  <tbody>${report.byWorker.length ? report.byWorker.map((r) => `<tr><td>${esc(r.name)}</td><td style="text-align:right">${r.count}</td></tr>`).join("") : `<tr><td colspan="2" style="text-align:center;color:#94a3b8;font-style:italic">No data</td></tr>`}</tbody>
</table>

<h2>Skill independence</h2>
<table>
  <thead><tr><th>Skill</th><th style="text-align:right">Assessed</th><th style="text-align:right">Independent</th><th style="text-align:right">Independent %</th></tr></thead>
  <tbody>${skillRows}</tbody>
</table>

<h2>Recent records</h2>
<table>
  <thead><tr><th>Date</th><th>Workbook</th><th>Worker</th><th>Status</th><th>Outcome</th><th style="text-align:right">Hours</th></tr></thead>
  <tbody>${recentRows}</tbody>
</table>

<div class="footer">SZ-Jie Support Services · Shift Note Reports · Generated ${esc(generated)}</div>
</body></html>`;
}