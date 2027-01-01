import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { logAudit } from "@/utils/auditLog";
import { complaintAckDue } from "@/utils/reportingDeadlines";
import { formatDate } from "@/lib/utils";

export default function ComplaintResolutionEditor({ complaint, onSaved }) {
  const [resolution, setResolution] = useState(complaint.resolution || "");
  const [resolvedDate, setResolvedDate] = useState(complaint.resolved_date || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [safeguarding, setSafeguarding] = useState(!!complaint.safeguarding_concern);
  const [safeguardingActions, setSafeguardingActions] = useState(complaint.safeguarding_actions || "");
  const [advocacyOffered, setAdvocacyOffered] = useState(!!complaint.advocacy_offered);
  const [outcomeShared, setOutcomeShared] = useState(!!complaint.outcome_shared);
  const [outcomeSharedDate, setOutcomeSharedDate] = useState(complaint.outcome_shared_date || "");
  const [escalationRights, setEscalationRights] = useState(!!complaint.escalation_rights_provided);

  const ackDue = complaintAckDue(complaint.date_received);
  const today = new Date().toISOString().slice(0, 10);
  const ackOverdue = !complaint.acknowledged_date && ackDue && ackDue < today;

  const pushHistory = async (me, action) => [...(complaint.history || []), { at: new Date().toISOString(), by: me?.email || "", action }];

  const acknowledge = async () => {
    const me = await base44.auth.me();
    await base44.entities.Complaint.update(complaint.id, {
      acknowledged_date: today,
      history: await pushHistory(me, "Acknowledged"),
    });
    await logAudit("update", "Complaint", complaint.id, complaint.participant_name || "", "Complaint acknowledged");
    onSaved?.();
  };

  const saveResolution = async () => {
    setError("");
    if (!resolution.trim()) { setError("Resolution is required."); return; }
    if (!resolvedDate) { setError("Resolved date is required."); return; }
    if (safeguarding && !safeguardingActions.trim()) { setError("Record the safeguarding actions or referrals taken."); return; }
    if (outcomeShared && !outcomeSharedDate) { setError("Record the date the outcome was shared with the complainant."); return; }
    setSaving(true);
    const me = await base44.auth.me();
    await base44.entities.Complaint.update(complaint.id, {
      resolution: resolution.trim(),
      resolved_date: resolvedDate,
      safeguarding_concern: safeguarding,
      safeguarding_actions: safeguardingActions.trim(),
      advocacy_offered: advocacyOffered,
      outcome_shared: outcomeShared,
      outcome_shared_date: outcomeShared ? outcomeSharedDate : "",
      escalation_rights_provided: escalationRights,
      history: await pushHistory(me, "Resolution recorded"),
    });
    await logAudit("update", "Complaint", complaint.id, complaint.participant_name || "", "Resolution recorded");
    setSaving(false);
    onSaved?.();
  };

  return (
    <div className="space-y-3">
      <div className={`rounded-xl p-3 text-[11px] font-bold flex items-center justify-between gap-2 ${complaint.acknowledged_date ? "bg-emerald-50 text-emerald-700" : ackOverdue ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>
        <span>
          {complaint.acknowledged_date
            ? `Acknowledged ${formatDate(complaint.acknowledged_date)}`
            : `Acknowledgement due ${formatDate(ackDue)}${ackOverdue ? " — overdue" : ""}`}
        </span>
        {!complaint.acknowledged_date && (
          <Button size="sm" onClick={acknowledge} className="rounded-lg text-[10px] font-bold h-6 px-2">Mark acknowledged</Button>
        )}
      </div>

      <div className="bg-secondary rounded-xl p-4 space-y-2">
        <Label className="text-xs">Resolution / Actions Taken</Label>
        <Textarea value={resolution} onChange={(e) => setResolution(e.target.value)} className="h-20 bg-card" placeholder="How was the complaint resolved?" />
        <div>
          <Label className="text-xs">Resolved Date</Label>
          <Input type="date" value={resolvedDate} onChange={(e) => setResolvedDate(e.target.value)} className="bg-card" />
        </div>
        <div className="border-t border-border pt-2 space-y-2">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Safeguarding & outcome</p>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={safeguarding} onChange={(e) => setSafeguarding(e.target.checked)} />
            Safeguarding concern — risk of harm to a participant
          </label>
          {safeguarding && (
            <Textarea value={safeguardingActions} onChange={(e) => setSafeguardingActions(e.target.value)} className="h-16 bg-card" placeholder="Actions taken / referrals (NDIS Commission, police, child protection, internal review)..." />
          )}
          <label className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={advocacyOffered} onChange={(e) => setAdvocacyOffered(e.target.checked)} />
            Advocacy / independent support offered to the complainant
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={escalationRights} onChange={(e) => setEscalationRights(e.target.checked)} />
            Right to escalate (NDIS Commission / external) explained
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={outcomeShared} onChange={(e) => setOutcomeShared(e.target.checked)} />
            Outcome shared with the complainant
          </label>
          {outcomeShared && (
            <Input type="date" value={outcomeSharedDate} onChange={(e) => setOutcomeSharedDate(e.target.value)} className="bg-card" />
          )}
        </div>
        {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
        <Button size="sm" onClick={saveResolution} disabled={saving} className="rounded-lg text-xs font-bold">{saving ? "Saving..." : "Save Resolution"}</Button>
      </div>
    </div>
  );
}