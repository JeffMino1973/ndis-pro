import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { logAudit } from "@/utils/auditLog";
import { incidentNotificationDue } from "@/utils/reportingDeadlines";
import { formatDate } from "@/lib/utils";

const CATEGORIES = ["Death", "Serious Injury", "Sexual Misconduct", "Child Related", "Use of Restrictive Practice", "Unauthorised Restrictive Practice", "Other"];

export default function IncidentManageDialog({ incident, onClose, onSaved }) {
  const [d, setD] = useState({ ...incident });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (f, v) => setD((p) => ({ ...p, [f]: v }));

  const due = d.reportable ? incidentNotificationDue(d) : "";

  const save = async () => {
    setError("");
    if (d.status === "Resolved") {
      if (!d.investigation_findings?.trim() || !d.corrective_actions?.trim()) {
        setError("To resolve an incident, record the investigation findings and corrective actions.");
        return;
      }
      if (d.reportable && !d.notified_commission) {
        setError("This is a reportable incident — it must be notified to the NDIS Commission before it can be closed.");
        return;
      }
    }
    if (d.reportable && !d.reportable_category) {
      setError("Select the reportable category.");
      return;
    }
    if (d.notified_commission && !d.notified_date) {
      setError("Record the date the NDIS Commission was notified.");
      return;
    }
    setSaving(true);
    const me = await base44.auth.me();
    const changes = [];
    if (d.status !== incident.status) changes.push(`Status: ${incident.status} → ${d.status}`);
    if (!!d.notified_commission !== !!incident.notified_commission) changes.push(d.notified_commission ? "Marked notified to Commission" : "Notification unmarked");
    if (d.reportable !== incident.reportable) changes.push(d.reportable ? "Marked reportable" : "Marked not reportable");
    const payload = {
      status: d.status,
      reportable: !!d.reportable,
      reportable_category: d.reportable ? d.reportable_category : "",
      notified_commission: !!d.notified_commission,
      notified_date: d.notified_date || "",
      commission_reference: d.commission_reference || "",
      investigation_findings: d.investigation_findings || "",
      corrective_actions: d.corrective_actions || "",
      closed_by: d.status === "Resolved" ? (me?.email || "") : "",
      closed_at: d.status === "Resolved" ? new Date().toISOString() : "",
      history: [...(incident.history || []), { at: new Date().toISOString(), by: me?.email || "", action: changes.join("; ") || "Updated" }],
    };
    await base44.entities.Incident.update(incident.id, payload);
    await logAudit("update", "Incident", incident.id, incident.participant_name || "", changes.join("; ") || "Incident updated");
    setSaving(false);
    onSaved();
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Manage Incident</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Status</Label>
              <Select value={d.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["Open", "Under Investigation", "Resolved"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Reportable Category</Label>
              <Select value={d.reportable_category || ""} onValueChange={(v) => set("reportable_category", v)} disabled={!d.reportable}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold">
            <input type="checkbox" checked={!!d.reportable} onChange={(e) => set("reportable", e.target.checked)} />
            Reportable incident (NDIS Commission notification required)
          </label>

          {d.reportable && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-800 space-y-2">
              <p className="font-black">Notify the NDIS Commission by {formatDate(due)}</p>
              <label className="flex items-center gap-2 font-bold">
                <input type="checkbox" checked={!!d.notified_commission} onChange={(e) => set("notified_commission", e.target.checked)} />
                Notified
              </label>
              {d.notified_commission && (
                <div className="grid grid-cols-2 gap-2">
                  <Input type="date" value={d.notified_date || ""} onChange={(e) => set("notified_date", e.target.value)} className="h-8 text-xs bg-white" />
                  <Input placeholder="Commission reference" value={d.commission_reference || ""} onChange={(e) => set("commission_reference", e.target.value)} className="h-8 text-xs bg-white" />
                </div>
              )}
            </div>
          )}

          <div>
            <Label className="text-xs">Investigation Findings</Label>
            <Textarea value={d.investigation_findings || ""} onChange={(e) => set("investigation_findings", e.target.value)} className="h-20 mt-1" placeholder="What did the investigation find?" />
          </div>
          <div>
            <Label className="text-xs">Corrective Actions</Label>
            <Textarea value={d.corrective_actions || ""} onChange={(e) => set("corrective_actions", e.target.value)} className="h-16 mt-1" placeholder="What has been done to prevent recurrence?" />
          </div>

          {error && <p className="text-xs font-bold text-rose-600">{error}</p>}

          <div className="flex gap-2">
            <Button onClick={save} disabled={saving} className="rounded-xl font-bold flex-1">{saving ? "Saving..." : "Save"}</Button>
            <Button variant="outline" onClick={onClose} className="rounded-xl font-bold">Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}