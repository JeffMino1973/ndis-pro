import { useEffect, useState } from "react";
import { Loader2, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchPrivateText, openPrivateFile } from "@/utils/privateFile";

export default function PolicyDocViewer({ record, onClose }) {
  const [html, setHtml] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setHtml("");
    setError("");
    setLoading(true);
    if (!record?.file_url) { setLoading(false); return; }
    fetchPrivateText(record.file_url)
      .then((text) => { if (active) setHtml(text); })
      .catch(() => { if (active) setError("Could not load this document."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [record]);

  if (!record) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-stretch sm:items-center justify-center p-0 sm:p-6" onClick={onClose}>
      <div className="bg-card w-full max-w-4xl h-full sm:h-[90vh] rounded-none sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 p-4 border-b border-border">
          <div className="min-w-0">
            <p className="text-[11px] font-black text-primary">{record.policy_id} · v{record.version}</p>
            <p className="font-black text-sm truncate">{record.title}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {record.original_file_url && (
              <Button size="sm" variant="outline" onClick={() => openPrivateFile(record.original_file_url)} className="rounded-xl text-xs font-bold h-8 gap-1">
                <Download size={12} /> Word file
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={onClose} className="rounded-xl h-8 w-8 p-0"><X size={16} /></Button>
          </div>
        </div>
        <div className="flex-1 bg-white overflow-hidden">
          {loading ? (
            <div className="h-full flex items-center justify-center text-muted-foreground"><Loader2 className="animate-spin" /></div>
          ) : error ? (
            <div className="h-full flex items-center justify-center text-sm text-muted-foreground">{error}</div>
          ) : (
            <iframe title={record.title} srcDoc={html} sandbox="" className="w-full h-full border-0" />
          )}
        </div>
      </div>
    </div>
  );
}