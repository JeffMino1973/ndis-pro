import { base44 } from "@/api/base44Client";

// Each workbook HTML file keeps its records in the browser's localStorage under
// this key. The workbook is opened in a same-origin blob iframe, so it shares
// this page's storage — we hydrate it before opening and save every change
// back to the ShiftNoteRecord entity so reports and trends can be built on it.
export function workbookStorageKey(workbookKey) {
  return `shift-notes-2027-individual-${workbookKey}-v1`;
}

function readLocal(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { records: [], audit: [] };
    const parsed = JSON.parse(raw);
    return {
      records: Array.isArray(parsed.records) ? parsed.records : [],
      audit: Array.isArray(parsed.audit) ? parsed.audit : [],
    };
  } catch {
    return { records: [], audit: [] };
  }
}

function isPracticeRecord(r) {
  return String(r?.id || "").startsWith("practice-") || String(r?.worker || "").startsWith("TRAINING");
}

async function loadDbRecords(templateKey) {
  try {
    const page = await base44.entities.ShiftNoteRecord.filter({ template_key: templateKey }, { limit: 500 });
    return Array.isArray(page) ? page : page.items || [];
  } catch {
    return [];
  }
}

// Merge records saved in the database into this device's workbook store.
// Returns a map of record_id -> { id, updatedAt } for the sync step.
export async function hydrateWorkbookStore(workbookKey) {
  const storageKey = workbookStorageKey(workbookKey);
  const local = readLocal(storageKey);
  const remote = await loadDbRecords(workbookKey);

  const known = {};
  const merged = new Map();

  for (const r of local.records) merged.set(r.id, r);

  for (const row of remote) {
    let rec = null;
    try {
      rec = JSON.parse(row.data);
    } catch {
      rec = null;
    }
    if (!rec) continue;
    known[rec.id] = { id: row.id, updatedAt: rec.updatedAt || "" };
    const existing = merged.get(rec.id);
    if (!existing || String(rec.updatedAt || "") > String(existing.updatedAt || "")) {
      merged.set(rec.id, rec);
    }
  }

  try {
    localStorage.setItem(storageKey, JSON.stringify({ records: [...merged.values()], audit: local.audit }));
  } catch {
    /* storage unavailable */
  }
  return known;
}

// Push every workbook record into the ShiftNoteRecord entity (create or update).
export async function syncWorkbookStore(workbookKey, templateLabel, known = {}) {
  const storageKey = workbookStorageKey(workbookKey);
  const local = readLocal(storageKey);
  const records = local.records.filter((r) => r && r.id && !isPracticeRecord(r));

  const creates = [];
  const updates = [];

  for (const r of records) {
    const payload = {
      record_id: r.id,
      template_key: workbookKey,
      template_label: templateLabel || "",
      shift_date: r.date || "",
      worker: r.worker || "",
      status: r.status || "draft",
      version: Number(r.version) || 0,
      data: JSON.stringify(r),
    };
    const k = known[r.id];
    if (k?.id) {
      if (String(k.updatedAt || "") !== String(r.updatedAt || "")) {
        updates.push({ payload: { id: k.id, ...payload }, updatedAt: r.updatedAt || "" });
      }
    } else {
      creates.push({ payload, updatedAt: r.updatedAt || "" });
    }
  }

  let synced = 0;
  if (creates.length) {
    const created = await base44.entities.ShiftNoteRecord.bulkCreate(creates.map((c) => c.payload));
    (created || []).forEach((row) => {
      const src = creates.find((c) => c.payload.record_id === row.record_id);
      known[row.record_id] = { id: row.id, updatedAt: src?.updatedAt || "" };
    });
    synced += creates.length;
  }
  if (updates.length) {
    await base44.entities.ShiftNoteRecord.bulkUpdate(updates.map((u) => u.payload));
    updates.forEach((u) => {
      if (known[u.payload.record_id]) known[u.payload.record_id].updatedAt = u.updatedAt;
    });
    synced += updates.length;
  }
  return synced;
}