import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, LogOut, FileText, User, ClipboardList, Receipt, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

const TABS = [
  { id: "details", label: "My Details", icon: User },
  { id: "documents", label: "My Documents", icon: FileText },
  { id: "agreements", label: "Agreements", icon: ClipboardList },
  { id: "invoices", label: "Invoices", icon: Receipt },
];

export default function MyPortal() {
  const [me, setMe] = useState(null);
  const [bundles, setBundles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("details");

  useEffect(() => { load(); }, []);

  const load = async () => {
    const user = await base44.auth.me();
    setMe(user);

    // Refresh this login's approved access first, so an expired grant drops off straight away.
    await base44.functions.invoke("syncParticipantAccess", {});

    const grants = await base44.entities.ParticipantAccess.filter({ user_email: user.email, status: "Active" });
    const today = new Date().toISOString().slice(0, 10);
    const active = (grants || []).filter(
      (g) => (!g.start_date || g.start_date <= today) && (!g.end_date || g.end_date >= today)
    );

    const out = [];
    for (const g of active) {
      const p = await base44.entities.Participant.get(g.participant_id).catch(() => null);
      if (!p) continue;
      const [docs, agreements, invoices] = await Promise.all([
        base44.entities.Document.filter({ participant_name: p.name }),
        base44.entities.ServiceAgreement.filter({ participant_name: p.name }),
        base44.entities.Invoice.filter({ participant_name: p.name }),
      ]);
      out.push({ grant: g, participant: p, docs: docs || [], agreements: agreements || [], invoices: invoices || [] });
    }
    setBundles(out);
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 size={28} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-primary">Participant Portal</p>
            <p className="text-sm font-bold">{me?.full_name || me?.email}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => base44.auth.logout("/")} className="rounded-xl gap-2 font-bold">
            <LogOut size={14} /> Sign out
          </Button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {bundles.length === 0 && (
          <div className="bg-card border border-border rounded-2xl p-8 text-center space-y-2">
            <p className="font-black">No participant access is linked to this login</p>
            <p className="text-sm text-muted-foreground">
              If you are a participant or an approved representative, ask your provider to grant access to your login email ({me?.email}).
              Access ends automatically on the approved end date.
            </p>
          </div>
        )}

        {bundles.map(({ grant, participant: p, docs, agreements, invoices }) => (
          <div key={grant.id} className="space-y-4">
            <div className="flex items-center gap-3">
              {p.photo_url ? (
                <img src={p.photo_url} alt="" className="w-12 h-12 rounded-2xl object-cover" />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-black text-lg">
                  {p.name?.charAt(0)}
                </div>
              )}
              <div>
                <h1 className="text-2xl font-black tracking-tight">{p.name}</h1>
                <p className="text-xs text-muted-foreground">
                  {grant.access_role} access{grant.authority_scope ? ` · ${grant.authority_scope}` : ""}
                  {grant.end_date ? ` · until ${formatDate(grant.end_date)}` : ""}
                </p>
              </div>
            </div>

            <div className="flex gap-1 bg-secondary p-1 rounded-2xl overflow-x-auto">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${tab === t.id ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <t.icon size={13} /> {t.label}
                </button>
              ))}
            </div>

            {tab === "details" && (
              <div className="bg-card border border-border rounded-2xl p-5">
                {[
                  ["NDIS Number", p.ndis_number],
                  ["Plan Type", p.plan_type],
                  ["Status", p.status],
                  ["Date of Birth", formatDate(p.date_of_birth)],
                  ["Phone", p.phone],
                  ["Email", p.email],
                  ["Address", p.address],
                  ["Primary Disability", p.primary_disability],
                  ["Next Plan Review", formatDate(p.next_review)],
                  ["Plan Coordinator", p.plan_coordinator_name],
                  ["Emergency Contact", p.emergency_contact_name ? `${p.emergency_contact_name}${p.emergency_contact_phone ? ` · ${p.emergency_contact_phone}` : ""}` : ""],
                ].filter(([, v]) => v).map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between py-2 border-b border-border last:border-0 gap-4">
                    <span className="text-sm text-muted-foreground">{label}</span>
                    <span className="text-sm font-bold text-right">{value}</span>
                  </div>
                ))}
              </div>
            )}

            {tab === "documents" && (
              docs.length === 0 ? (
                <Empty text="No documents shared with you yet." />
              ) : (
                <div className="space-y-2">
                  {docs.map((d) => (
                    <div key={d.id} className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{d.document_name}</p>
                        <p className="text-xs text-muted-foreground">{d.document_type || "Document"}{d.upload_date ? ` · ${formatDate(d.upload_date)}` : ""}</p>
                      </div>
                      {d.file_url && (
                        <a href={d.file_url} target="_blank" rel="noopener noreferrer">
                          <Button size="sm" variant="outline" className="rounded-xl gap-1 text-xs font-bold h-7 px-2">
                            <ExternalLink size={11} /> Open
                          </Button>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )
            )}

            {tab === "agreements" && (
              agreements.length === 0 ? (
                <Empty text="No service agreements on file." />
              ) : (
                <div className="space-y-2">
                  {agreements.map((a) => (
                    <div key={a.id} className="bg-card border border-border rounded-xl p-4">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <p className="font-bold text-sm">{formatDate(a.start_date) || "—"} → {formatDate(a.end_date) || "ongoing"}</p>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">{a.status}</span>
                      </div>
                      {(a.services || []).map((s, i) => (
                        <p key={i} className="text-xs text-muted-foreground">
                          {s.support_item_code || s.ndis_code} · {s.description} · {s.hours || 0} hrs · ${Number(s.amount || 0).toFixed(2)}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              )
            )}

            {tab === "invoices" && (
              invoices.length === 0 ? (
                <Empty text="No invoices on file." />
              ) : (
                <div className="space-y-2">
                  {invoices.map((inv) => (
                    <div key={inv.id} className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-sm">{inv.invoice_number || "Invoice"}</p>
                        <p className="text-xs text-muted-foreground">Issued {formatDate(inv.issue_date)} · {inv.status}</p>
                      </div>
                      <p className="font-black">${Number(inv.total || 0).toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        ))}
      </main>
    </div>
  );
}

function Empty({ text }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-8 text-center text-sm text-muted-foreground italic">{text}</div>
  );
}