import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { format, parseISO } from "date-fns";
import { Button } from "@/components/ui/button";
import { Plus, ClipboardList, Loader2, ChevronDown, ChevronUp, FileText, ExternalLink, BarChart3 } from "lucide-react";
import { Link } from "react-router-dom";
import ShiftNoteTemplatePicker from "@/components/shiftnotes/ShiftNoteTemplatePicker";
import ShiftNoteWorkbook from "@/components/shiftnotes/ShiftNoteWorkbook";
import { getDayOfWeek, SHIFT_NOTE_TEMPLATES } from "@/utils/shiftNoteTemplates";
import { formatDate } from "@/lib/utils";
import { attachBlankShiftNotes } from "@/utils/attachShiftNotes";
import ShiftNoteEvidence from "@/components/shiftnotes/ShiftNoteEvidence";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

const DAY_COLORS = {
  Monday: "bg-blue-100 text-blue-700",
  Tuesday: "bg-amber-100 text-amber-700",
  Wednesday: "bg-purple-100 text-purple-700",
  Thursday: "bg-rose-100 text-rose-700",
  Friday: "bg-emerald-100 text-emerald-700",
  Saturday: "bg-cyan-100 text-cyan-700",
  Sunday: "bg-orange-100 text-orange-700",
};

export default function ShiftNotes() {
  const [notes, setNotes] = useState([]);
  const [staffMembers, setStaffMembers] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [allShifts, setAllShifts] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const [creating, setCreating] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [activeWorkbookNote, setActiveWorkbookNote] = useState(null);

  useEffect(() => {
    async function load() {
      const [me, allNotes, allStaff, allParticipants, shifts] = await Promise.all([
        base44.auth.me(),
        base44.entities.ShiftNote.list("-shift_date"),
        base44.entities.StaffMember.list(),
        base44.entities.Participant.list(),
        base44.entities.Shift.list("-date", 500),
      ]);
      setUser(me);
      setStaffMembers(allStaff);
      setParticipants(allParticipants);
      setAllShifts(shifts);
      // Attach a blank shift note (2027 workbook) to every rostered shift that doesn't have one yet
      let notes = allNotes;
      try {
        const created = await attachBlankShiftNotes(shifts);
        if (created > 0) notes = await base44.entities.ShiftNote.list("-shift_date");
      } catch {
        /* keep existing notes if attaching fails */
      }
      setNotes(notes);
      setLoading(false);
    }
    load();
  }, []);

  const refreshNotes = async () => {
    const updated = await base44.entities.ShiftNote.list("-shift_date");
    setNotes(updated);
  };

  // Match a shift note template selection to a rostered shift by staff/participant/date
  const matchShift = () => {
    const myName = (user?.full_name || "").toLowerCase().trim();
    if (!myName) return null;
    const today = new Date().toISOString().split("T")[0];
    const ci = (a, b) => (a || "").toLowerCase().trim() === b;
    // Prefer today's shift, then most recent upcoming/past shift
    const myShifts = allShifts.filter(s => ci(s.staff_name, myName));
    const todays = myShifts.find(s => s.date === today);
    if (todays) return todays;
    const sorted = [...myShifts].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    return sorted[0] || null;
  };

  const handleTemplateSelect = async (tpl) => {
    setCreating(true);
    const shift = matchShift();
    const dow = getDayOfWeek(shift?.date);
    await base44.entities.ShiftNote.create({
      staff_name: user?.full_name || shift?.staff_name || "",
      participant_name: shift?.participant_name || "",
      shift_date: shift?.date || new Date().toISOString().split("T")[0],
      shift_id: shift?.id || "",
      day_of_week: dow || "",
      program_type: shift?.program_type || tpl.program_types[0] || "Other",
      template_id: tpl.id,
      template_label: tpl.label,
      template_url: tpl.url,
      status: "Submitted",
      submitted_by: user?.email || "",
      submitted_at: new Date().toISOString(),
    });
    await refreshNotes();
    setCreating(false);
    setShowPicker(false);
    // Open the workbook in-portal instead of a new tab
    setActiveWorkbookNote({
      template_url: tpl.url,
      template_label: tpl.label,
      workbookKey: tpl.workbookKey,
      shiftInfo: shift,
      status: "Draft",
    });
  };

  const handleMarkReviewed = async () => {
    if (!activeWorkbookNote?.id) return;
    const me = await base44.auth.me();
    await base44.entities.ShiftNote.update(activeWorkbookNote.id, {
      status: "Reviewed",
      reviewed_by: me?.email || "",
      reviewed_at: new Date().toISOString(),
    });
    await refreshNotes();
    setActiveWorkbookNote(null);
  };

  // Reopening a reviewed note requires an amendment reason — it is recorded on the note
  const reopenForAmendment = async (note) => {
    const reason = window.prompt("Reason for reopening this reviewed note:");
    if (!reason || !reason.trim()) return;
    const me = await base44.auth.me();
    await base44.entities.ShiftNote.update(note.id, {
      status: "Submitted",
      amendments: [...(note.amendments || []), { at: new Date().toISOString(), by: me?.email || "", reason: reason.trim() }],
    });
    await refreshNotes();
  };

  const openNoteWorkbook = (note) => {
    setActiveWorkbookNote({
      ...note,
      workbookKey: SHIFT_NOTE_TEMPLATES.find(t => t.id === note.template_id)?.workbookKey,
      shiftInfo: { participant_name: note.participant_name, date: note.shift_date, staff_name: note.staff_name },
    });
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 size={28} className="animate-spin text-muted-foreground" />
    </div>
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const cutoff = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const sameName = (a, b) => (a || "").toLowerCase().trim() === (b || "").toLowerCase().trim();
  const hasNote = (s) => notes.some((n) => n.status !== "Draft" && (n.shift_id === s.id || (n.shift_date === s.date && sameName(n.staff_name, s.staff_name))));
  const completedNoNote = allShifts.filter((s) => s.status === "Completed" && s.date >= cutoff && s.date <= todayIso && !hasNote(s));
  const awaitingReview = notes.filter((n) => n.status === "Submitted").length;

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary/10 flex items-center justify-center">
            <ClipboardList size={22} className="text-primary" />
          </div>
          <div>
            <h2 className="text-2xl font-black tracking-tight">Shift Notes & Checklists</h2>
            <p className="text-sm text-muted-foreground">2027 workbooks · a blank note is attached to every rostered shift</p>
          </div>
        </div>
        {!showPicker && (
          <div className="flex items-center gap-2">
            <Link
              to="/shift-note-reports"
              className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-input bg-background hover:bg-accent text-sm font-bold"
            >
              <BarChart3 size={16} /> Reports
            </Link>
            <Button onClick={() => setShowPicker(true)} className="rounded-xl font-bold gap-2">
              <Plus size={16} /> New Shift Note
            </Button>
          </div>
        )}
      </div>

      {/* Delivery controls */}
      <div className="grid grid-cols-2 gap-3">
        <div className={`rounded-2xl border p-4 ${completedNoNote.length ? "bg-rose-50 border-rose-200" : "bg-card border-border"}`}>
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            {completedNoNote.length ? <AlertTriangle size={12} className="text-rose-600" /> : <CheckCircle2 size={12} className="text-emerald-600" />}
            Delivered shifts without a completed note (30 days)
          </p>
          <p className={`text-2xl font-black ${completedNoNote.length ? "text-rose-700" : ""}`}>{completedNoNote.length}</p>
          {completedNoNote.length > 0 && (
            <p className="text-[11px] text-rose-700 mt-1">
              {completedNoNote.slice(0, 3).map((s) => `${formatDate(s.date)} · ${s.staff_name}`).join(" · ")}
            </p>
          )}
        </div>
        <div className="bg-card border border-border rounded-2xl p-4">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Notes awaiting review</p>
          <p className="text-2xl font-black">{awaitingReview}</p>
          <p className="text-[11px] text-muted-foreground mt-1">Submitted and not yet reviewed</p>
        </div>
      </div>

      {/* Template Picker */}
      {showPicker && (
        <ShiftNoteTemplatePicker
          defaultStaffName={user?.full_name}
          matchedShift={matchShift()}
          onSelect={handleTemplateSelect}
          onCancel={() => setShowPicker(false)}
          creating={creating}
        />
      )}

      {/* List */}
      {!showPicker && (
        <div className="space-y-3">
          {notes.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground bg-card border border-border rounded-2xl">
              <ClipboardList size={40} className="mx-auto mb-3 text-muted-foreground/50" />
              <p className="font-bold text-sm">No shift notes yet</p>
              <p className="text-xs mt-1">Click "New Shift Note" to get started.</p>
            </div>
          ) : (
            notes.map(note => {
              const expanded = expandedId === note.id;
              return (
                <div key={note.id} className="bg-card border border-border rounded-2xl overflow-hidden">
                  <button
                    onClick={() => setExpandedId(expanded ? null : note.id)}
                    className="w-full flex items-center gap-3 p-4 text-left hover:bg-secondary/30 transition"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-[10px] font-black ${DAY_COLORS[note.day_of_week] || "bg-slate-100 text-slate-600"}`}>
                      {(note.day_of_week || "—").slice(0, 3)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm">{note.participant_name || "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(note.shift_date) || "—"} · {note.staff_name || "—"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                        {note.template_label || "Template"}
                      </span>
                      {expanded ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                    </div>
                  </button>

                  {expanded && (
                    <div className="border-t border-border p-4 space-y-3 bg-secondary/20">
                      {/* Template link — opens in-portal */}
                      {note.template_url ? (
                        <button
                          onClick={() => openNoteWorkbook(note)}
                          className="flex items-center justify-center gap-2 text-sm font-bold text-white bg-primary hover:bg-primary/90 rounded-xl px-4 py-3 transition w-full"
                        >
                          <FileText size={16} /> {note.template_label || "Open Shift Note Workbook"}
                        </button>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">No template linked to this shift note.</p>
                      )}

                      {/* Meta badges */}
                      <div className="flex flex-wrap gap-2 text-xs">
                        {note.program_type && (
                          <span className="bg-card border border-border rounded-lg px-2.5 py-1 font-semibold">{note.program_type}</span>
                        )}
                        {note.day_of_week && (
                          <span className="bg-card border border-border rounded-lg px-2.5 py-1 font-semibold">{note.day_of_week}</span>
                        )}
                        <span className={`rounded-lg px-2.5 py-1 font-black ${
                          note.status === "Submitted" ? "bg-blue-100 text-blue-700" :
                          note.status === "Reviewed" ? "bg-emerald-100 text-emerald-700" :
                          "bg-slate-100 text-slate-600"
                        }`}>{note.status}</span>
                      </div>

                      {/* Submission / review trail */}
                      {(note.reviewed_at || note.submitted_at || (note.amendments || []).length > 0) && (
                        <div className="text-[11px] text-muted-foreground space-y-0.5">
                          {note.submitted_at && <p>Submitted {formatDate(note.submitted_at.slice(0, 10))} {note.submitted_by ? `by ${note.submitted_by}` : ""}</p>}
                          {note.reviewed_at && <p>Reviewed {formatDate(note.reviewed_at.slice(0, 10))} {note.reviewed_by ? `by ${note.reviewed_by}` : ""}</p>}
                          {(note.amendments || []).map((a, i) => (
                            <p key={i} className="text-amber-700">Amended {formatDate((a.at || "").slice(0, 10))} by {a.by}: {a.reason}</p>
                          ))}
                        </div>
                      )}

                      {/* Evidence */}
                      <ShiftNoteEvidence note={note} onChanged={refreshNotes} />

                      {/* Reviewed notes must be reopened with a reason before editing */}
                      {note.status === "Reviewed" && (
                        <button
                          onClick={() => reopenForAmendment(note)}
                          className="w-full text-xs font-bold rounded-xl border border-input bg-background hover:bg-accent py-2"
                        >
                          Reopen for amendment (reason required)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Full-screen in-portal workbook viewer */}
      {activeWorkbookNote?.template_url && (
        <ShiftNoteWorkbook
          templateUrl={activeWorkbookNote.template_url}
          templateLabel={activeWorkbookNote.template_label}
          workbookKey={activeWorkbookNote.workbookKey}
          shiftInfo={activeWorkbookNote.shiftInfo}
          status={activeWorkbookNote.status}
          onClose={() => setActiveWorkbookNote(null)}
          onComplete={activeWorkbookNote.id ? handleMarkReviewed : undefined}
        />
      )}
    </div>
  );
}