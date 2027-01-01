import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { logAudit } from "@/utils/auditLog";

const OUTCOMES = ["Continue as authorised", "Reduce", "Eliminate", "Cease"];

const addMonths = (dateStr, months) => {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
};

export default function RPReviewDialog({ auth, onClose, onSaved }) {
  const [outcome, setOutcome] = useState(OUTCOMES[0]);
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!notes.trim()) { setError("Review notes are required."); return; }
    if (!date) { setError("Review date is required."); return; }
    setSaving(true);
    const me = await base44.auth.me();
    const months = auth.monitoring_frequency === "Quarterly" ? 3 : 1;
    await base44.entities.RestrictivePracticeAuthorisation.update(auth.id, {
      last_review_date: date,
      next_review_date: addMonths(date, months),
      reviews: [...(auth.reviews || []), { at: new Date().toISOString(), by: me?.email || "", outcome, notes: notes.trim() }],
    });
    await logAudit("update", "RestrictivePracticeAuthorisation", auth.id, auth.participant_name || "", `Monitoring review: ${outcome}`);
    setSaving(false);
    onSaved();
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Monitoring Review</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            {auth.participant_name} · {auth.practice_type}
            {auth.reduction_goal ? ` · Goal: ${auth.reduction_goal}` : ""}
          </p>
          <div>
            <Label className="text-xs">Review Date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Outcome</Label>
            <Select value={outcome} onValueChange={setOutcome}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{OUTCOMES.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Review Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="h-20" placeholder="Episodes since last review, effect of the practice, progress toward reduction..." />
          </div>
          {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <Button onClick={save} disabled={saving} className="rounded-xl font-bold flex-1">{saving ? "Saving..." : "Save Review"}</Button>
            <Button variant="outline" onClick={onClose} className="rounded-xl font-bold">Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}