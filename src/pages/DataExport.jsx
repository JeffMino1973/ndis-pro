import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Download, Loader2, Database, ShieldCheck, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { logAudit } from "@/utils/auditLog";
import {
  BACKUP_COLLECTIONS,
  BACKUP_GROUPS,
  downloadJSON,
  downloadCSV,
  fetchFullBackup,
} from "@/utils/backupCollections";
import CollectionCard from "@/components/dataexport/CollectionCard";

export default function DataExport() {
  const [loading, setLoading] = useState({});
  const [lastExported, setLastExported] = useState({});
  const [currentUser, setCurrentUser] = useState(null);
  const [lastFull, setLastFull] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  if (currentUser && currentUser.role !== "admin") {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="text-center space-y-4 max-w-md">
          <ShieldCheck size={48} className="mx-auto text-muted-foreground/30" />
          <h2 className="text-2xl font-black">Admin Access Required</h2>
          <p className="text-muted-foreground">Only administrators can export data for security reasons.</p>
        </div>
      </div>
    );
  }

  const handleExport = async (collection, fmt) => {
    const key = collection.name + fmt;
    setLoading((prev) => ({ ...prev, [key]: true }));
    try {
      const data = await base44.entities[collection.name].list("-created_date", 2000);
      const timestamp = new Date().toISOString().slice(0, 10);
      const filename = `${collection.name}_backup_${timestamp}.${fmt}`;
      if (fmt === "json") downloadJSON(data, filename);
      else downloadCSV(data, filename);
      await logAudit("export", collection.name, "", collection.label, `Exported ${data.length} records as ${fmt.toUpperCase()}`);
      setLastExported((prev) => ({
        ...prev,
        [collection.name]: { count: data.length, time: format(new Date(), "dd/MM/yyyy HH:mm"), fmt },
      }));
    } finally {
      setLoading((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleExportAll = async () => {
    setLoading((prev) => ({ ...prev, all: true }));
    try {
      const backup = await fetchFullBackup(base44);
      const timestamp = new Date().toISOString().slice(0, 10);
      downloadJSON(backup, `full_backup_${timestamp}.json`);
      setLastFull(backup);
      await logAudit(
        "export",
        "ALL",
        "",
        "Full System Backup",
        `Exported ${backup.total_records} records across ${backup.total_collections} collections`
      );
    } finally {
      setLoading((prev) => ({ ...prev, all: false }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center">
          <Database size={20} className="text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Data Backup & Export</h2>
          <p className="text-muted-foreground text-sm">
            Download every collection in your app as a recovery point
          </p>
        </div>
      </div>

      <div className="bg-primary/5 border border-primary/20 rounded-3xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ShieldCheck size={28} className="text-primary shrink-0" />
          <div>
            <p className="font-black text-base">Full System Backup</p>
            <p className="text-sm text-muted-foreground">
              All {BACKUP_COLLECTIONS.length} collections in one JSON file — store it safely offline
            </p>
            {lastFull && (
              <p className="text-xs text-emerald-600 font-semibold mt-1">
                Last backup: {lastFull.total_records} records across {lastFull.total_collections} collections
                {lastFull.failed.length > 0 && (
                  <span className="text-amber-600"> · {lastFull.failed.length} collection(s) could not be read</span>
                )}
              </p>
            )}
          </div>
        </div>
        <Button onClick={handleExportAll} disabled={loading.all} className="gap-2 rounded-xl font-bold shrink-0">
          {loading.all ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          Export Everything
        </Button>
      </div>

      {lastFull && lastFull.failed.length > 0 && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl px-4 py-3 text-xs">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span>Could not read: {lastFull.failed.join(", ")}. Export those tables individually below.</span>
        </div>
      )}

      {BACKUP_GROUPS.map((group) => {
        const items = BACKUP_COLLECTIONS.filter((c) => c.group === group);
        return (
          <div key={group} className="space-y-3">
            <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground">{group}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {items.map((c) => (
                <CollectionCard
                  key={c.name}
                  collection={c}
                  loading={loading[c.name + "json"] ? "json" : loading[c.name + "csv"] ? "csv" : null}
                  last={lastExported[c.name]}
                  onExport={(fmt) => handleExport(c, fmt)}
                />
              ))}
            </div>
          </div>
        );
      })}

      <p className="text-xs text-muted-foreground text-center">
        Tip: export weekly and save to a secure location (Google Drive, USB, email to yourself) as your manual backup.
      </p>
    </div>
  );
}