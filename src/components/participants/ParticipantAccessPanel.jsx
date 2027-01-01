import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, UserCheck, Plus, Mail, Ban, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

const EMPTY = {
  participant_id: "",
  user_email: "",
  user_name: "",
  access_role: "Participant",
  authority_scope: "",
  start_date: "",
  end_date: "",
};

export default function ParticipantAccessPanel() {
  const [grants, setGrants] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    const [g, p, u] = await Promise.all([
      base44.entities.ParticipantAccess.list("-created_date"),
      base44.entities.Participant.list(),
      base44.entities.User.list(),
    ]);
    setGrants(g || []);
    setParticipants(p || []);
    setUsers(u || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const sync = async (email) => {
    await base44.functions.invoke("syncParticipantAccess", { userEmail: email });
  };

  const hasLogin = (email) =>
    !!users.find((u) => (u.email || "").toLowerCase() === (email || "").trim().toLowerCase());

  const addGrant = async () => {
    const email = form.user_email.trim();
    if (!form.participant_id || !email) {
      setMsg({ ok: false, text: "Choose a participant and enter the person's email." });
      return;
    }
    setBusy(true);
    setMsg(null);
    const participant = participants.find((p) => p.id === form.participant_id);
    const me = await base44.auth.me();
    const today = new Date().toISOString().slice(0, 10);
    await base44.entities.ParticipantAccess.create({
      ...form,
      user_email: email,
      participant_name: participant?.name || "",
      status: "Active",
      approved_by: me?.email || "",
      approved_date: today,
    });
    await sync(email);
    setForm(EMPTY);
    await load();
    setMsg({
      ok: true,
      text: hasLogin(email)
        ? "Access granted. They can sign in at /my-portal with their existing login."
        : "Access granted. They have no login yet — use Send Login Invite below.",
    });
    setBusy(false);
  };

  const setStatus = async (grant, status) => {
    setBusy(true);
    await base44.entities.ParticipantAccess.update(grant.id, { status });
    await sync(grant.user_email);
    await load();
    setBusy(false);
  };

  const invite = async (grant) => {
    setBusy(true);
    setMsg(null);
    try {
      await base44.users.inviteUser(grant.user_email, "user");
      setMsg({ ok: true, text: `Login invite sent to ${grant.user_email}.` });
    } catch (e) {
      setMsg({ ok: false, text: e.message || "Could not send the invite." });
    }
    setBusy(false);
  };

  if (loading) return null;

  return (
    <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
      <div>
        <h3 className="font-black text-base flex items-center gap-2"><UserCheck size={16} className="text-primary" /> Participant Portal Access</h3>
        <p className="text-xs text-muted-foreground mt-1">
          Give a participant or their approved representative their own login. They only see the participant they are linked to —
          never an open lookup. Access ends automatically on the end date, or immediately when revoked.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div>
          <label className="text-xs font-bold text-muted-foreground">Participant</label>
          <select
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1"
            value={form.participant_id}
            onChange={(e) => setForm((f) => ({ ...f, participant_id: e.target.value }))}
          >
            <option value="">Select…</option>
            {participants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-bold text-muted-foreground">Login email</label>
          <input
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1"
            value={form.user_email}
            onChange={(e) => setForm((f) => ({ ...f, user_email: e.target.value }))}
            placeholder="name@email.com"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-muted-foreground">Person name</label>
          <input
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1"
            value={form.user_name}
            onChange={(e) => setForm((f) => ({ ...f, user_name: e.target.value }))}
          />
        </div>
        <div>
          <label className="text-xs font-bold text-muted-foreground">Access type</label>
          <select
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1"
            value={form.access_role}
            onChange={(e) => setForm((f) => ({ ...f, access_role: e.target.value }))}
          >
            <option>Participant</option>
            <option>Representative</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-bold text-muted-foreground">Authority scope</label>
          <input
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm mt-1"
            value={form.authority_scope}
            onChange={(e) => setForm((f) => ({ ...f, authority_scope: e.target.value }))}
            placeholder="e.g. All supports, or Billing only"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs font-bold text-muted-foreground">Start</label>
            <input type="date" className="flex h-9 w-full rounded-md border border-input bg-transparent px-2 py-1 text-sm mt-1"
              value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} />
          </div>
          <div>
            <label className="text-xs font-bold text-muted-foreground">End</label>
            <input type="date" className="flex h-9 w-full rounded-md border border-input bg-transparent px-2 py-1 text-sm mt-1"
              value={form.end_date} onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))} />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button size="sm" onClick={addGrant} disabled={busy} className="rounded-xl font-bold text-xs gap-2">
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Grant Access
        </Button>
        {msg && <p className={`text-xs font-bold ${msg.ok ? "text-emerald-600" : "text-rose-600"}`}>{msg.text}</p>}
      </div>

      {grants.length > 0 && (
        <div className="border-t border-border pt-3 space-y-2">
          {grants.map((g) => (
            <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 bg-secondary rounded-xl px-3 py-2">
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">
                  {g.user_name || g.user_email} · {g.access_role} · {g.participant_name}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {g.user_email}
                  {g.authority_scope ? ` · ${g.authority_scope}` : ""}
                  {g.end_date ? ` · ends ${formatDate(g.end_date)}` : ""}
                  {g.approved_by ? ` · approved by ${g.approved_by}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${g.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                  {g.status}
                </span>
                {!hasLogin(g.user_email) && (
                  <Button size="sm" variant="outline" onClick={() => invite(g)} disabled={busy} className="rounded-xl text-xs font-bold gap-1 h-7 px-2">
                    <Mail size={11} /> Send Login Invite
                  </Button>
                )}
                {g.status === "Active" ? (
                  <Button size="sm" variant="ghost" onClick={() => setStatus(g, "Revoked")} disabled={busy} className="rounded-xl text-xs font-bold text-rose-600 gap-1 h-7 px-2">
                    <Ban size={11} /> Revoke
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setStatus(g, "Active")} disabled={busy} className="rounded-xl text-xs font-bold gap-1 h-7 px-2">
                    <RotateCcw size={11} /> Reinstate
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}