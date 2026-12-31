import { SHIFT_NOTE_TEMPLATES } from "@/utils/shiftNoteTemplates";

// Aggregates saved ShiftNoteRecord rows into trend data for the reports page.
const PROMPT_LEVELS = [
  "Independent (required supervision maintained)",
  "Visual / gesture cue",
  "Brief verbal prompt",
  "Repeated verbal prompts",
  "Demonstration / modelling",
  "Direct assistance",
];
const DELIVERED_OUTCOMES = [
  "Completed as planned",
  "Completed with variation",
  "Partially completed",
];
const NO_INCIDENT = "No incident or concern observed";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthLabel(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || "—";
  const [y, m] = ym.split("-").map(Number);
  return `${MONTH_NAMES[m - 1] || m} ${String(y).slice(2)}`;
}

function minutesBetween(start, end) {
  const toMin = (s) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s || "")) return null;
    return Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  };
  const a = toMin(start);
  const b = toMin(end);
  if (a == null || b == null || b < a) return 0;
  return b - a;
}

export function skillLabel(key) {
  return String(key || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const workbookLabel = (key) =>
  SHIFT_NOTE_TEMPLATES.find((t) => t.workbookKey === key)?.label || key || "—";

// Parses the JSON payload of each saved row (skips corrupt rows and training records)
export function parseShiftNoteRecords(rows) {
  return (rows || [])
    .map((row) => {
      let r = null;
      try {
        r = JSON.parse(row.data);
      } catch {
        r = null;
      }
      if (!r || String(r.id || "").startsWith("practice-")) return null;
      return r;
    })
    .filter(Boolean);
}

export function buildShiftNoteReport(records) {
  const statusCounts = { draft: 0, final: 0, void: 0 };
  for (const r of records) {
    const s = r.status || "draft";
    statusCounts[s] = (statusCounts[s] || 0) + 1;
  }

  // Voided records stay visible in counts but are excluded from trends
  const active = records.filter((r) => r.status !== "void");

  const monthMap = new Map();
  const outcomeMap = new Map();
  const engagementMap = new Map();
  const progressMap = new Map();
  const incidentMap = new Map();
  const workbookMap = new Map();
  const workerMap = new Map();
  const skillMap = new Map();

  const inc = (map, key) => {
    if (!key) return;
    map.set(key, (map.get(key) || 0) + 1);
  };

  let delivered = 0;
  let totalMinutes = 0;
  let assessed = 0;
  let independent = 0;
  let concerns = 0;

  for (const r of active) {
    const month = (r.date || "").slice(0, 7) || "Unknown";
    if (!monthMap.has(month)) {
      monthMap.set(month, { month, records: 0, delivered: 0, minutes: 0, assessed: 0, independent: 0, concerns: 0 });
    }
    const m = monthMap.get(month);
    m.records++;

    const mins = minutesBetween(r.start, r.end);
    totalMinutes += mins;
    m.minutes += mins;

    if (DELIVERED_OUTCOMES.includes(r.outcome)) {
      delivered++;
      m.delivered++;
    }

    inc(outcomeMap, r.outcome);
    inc(engagementMap, r.engagement);
    inc(progressMap, r.progress);
    inc(incidentMap, r.incident);
    inc(workbookMap, r.template);
    inc(workerMap, r.worker);

    if (r.incident && r.incident !== NO_INCIDENT) {
      concerns++;
      m.concerns++;
    }

    for (const [k, v] of Object.entries(r.skills || {})) {
      if (!PROMPT_LEVELS.includes(v)) continue;
      assessed++;
      m.assessed++;
      const isInd = v === PROMPT_LEVELS[0];
      if (isInd) {
        independent++;
        m.independent++;
      }
      if (!skillMap.has(k)) skillMap.set(k, { key: k, label: skillLabel(k), assessed: 0, independent: 0 });
      const s = skillMap.get(k);
      s.assessed++;
      if (isInd) s.independent++;
    }
  }

  const monthly = [...monthMap.values()]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      ...m,
      label: monthLabel(m.month),
      hours: Math.round((m.minutes / 60) * 10) / 10,
      independentPct: m.assessed ? Math.round((m.independent / m.assessed) * 100) : null,
    }));

  const toList = (map, labelFn) =>
    [...map.entries()]
      .map(([name, count]) => ({ name: labelFn ? labelFn(name) : name, count }))
      .sort((a, b) => b.count - a.count);

  const skills = [...skillMap.values()]
    .map((s) => ({ ...s, pct: s.assessed ? Math.round((s.independent / s.assessed) * 100) : 0 }))
    .sort((a, b) => b.assessed - a.assessed);

  const recent = [...active]
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
    .slice(0, 25)
    .map((r) => ({
      id: r.id,
      date: r.date || "",
      workbook: workbookLabel(r.template),
      worker: r.worker || "—",
      status: r.status || "draft",
      outcome: r.outcome || "—",
      engagement: r.engagement || "—",
      hours: Math.round((minutesBetween(r.start, r.end) / 60) * 10) / 10,
    }));

  return {
    total: records.length,
    activeCount: active.length,
    statusCounts,
    delivered,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    assessed,
    independent,
    independentPct: assessed ? Math.round((independent / assessed) * 100) : 0,
    concerns,
    monthly,
    outcomes: toList(outcomeMap),
    engagement: toList(engagementMap),
    progress: toList(progressMap),
    incidents: toList(incidentMap),
    byWorkbook: toList(workbookMap, workbookLabel),
    byWorker: toList(workerMap),
    skills,
    recent,
  };
}