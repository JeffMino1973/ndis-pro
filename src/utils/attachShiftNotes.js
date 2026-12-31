import { base44 } from "@/api/base44Client";
import { getTemplateForShift, getDayOfWeek, SHIFT_NOTE_ATTACH_FROM } from "@/utils/shiftNoteTemplates";

const CHUNK = 100;

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

// Attaches a blank shift note (linked to the matching 2027 workbook) to every
// rostered shift from 01/01/2027 onward that doesn't have one yet.
// Returns the number of notes created.
export async function attachBlankShiftNotes(shifts) {
  const eligible = (shifts || []).filter(
    (s) => s && s.id && s.date && s.date >= SHIFT_NOTE_ATTACH_FROM && s.status !== "Cancelled"
  );
  if (!eligible.length) return 0;

  const existing = new Set();
  for (const part of chunk(eligible, CHUNK)) {
    const page = await base44.entities.ShiftNote.filter(
      { shift_id: { $in: part.map((s) => s.id) } },
      { limit: CHUNK }
    );
    const rows = Array.isArray(page) ? page : page.items || [];
    rows.forEach((n) => existing.add(n.shift_id));
  }

  const toCreate = [];
  for (const s of eligible) {
    if (existing.has(s.id)) continue;
    const tpl = getTemplateForShift(s);
    if (!tpl) continue;
    toCreate.push({
      staff_name: s.staff_name || "",
      participant_name: s.participant_name || "",
      shift_date: s.date,
      shift_id: s.id,
      day_of_week: getDayOfWeek(s.date),
      program_type: s.program_type || tpl.program_types[0] || "Other",
      template_id: tpl.id,
      template_label: tpl.label,
      template_url: tpl.url,
      status: "Draft",
    });
  }

  let created = 0;
  for (const part of chunk(toCreate, CHUNK)) {
    await base44.entities.ShiftNote.bulkCreate(part);
    created += part.length;
  }
  return created;
}