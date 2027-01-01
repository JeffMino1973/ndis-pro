import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Paperclip, Loader2, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

/**
 * Evidence files attached to a shift note.
 * Files are uploaded to private storage — each open creates a short-lived signed link.
 */
export default function ShiftNoteEvidence({ note, onChanged }) {
  const [uploading, setUploading] = useState(false);
  const [opening, setOpening] = useState(null);
  const [error, setError] = useState("");

  const evidence = note.evidence || [];

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const me = await base44.auth.me();
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const next = [...evidence, {
        name: file.name,
        file_uri,
        caption: "",
        uploaded_by: me?.email || "",
        uploaded_at: new Date().toISOString(),
      }];
      await base44.entities.ShiftNote.update(note.id, { evidence: next });
      onChanged?.();
    } catch {
      setError("Upload failed — please try again.");
    }
    setUploading(false);
  };

  const open = async (item) => {
    setOpening(item.file_uri);
    setError("");
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: item.file_uri });
      window.open(signed_url, "_blank", "noopener,noreferrer");
    } catch {
      setError("Could not open this file.");
    }
    setOpening(null);
  };

  const remove = async (item) => {
    if (!window.confirm(`Remove ${item.name} from this shift note?`)) return;
    const next = evidence.filter((x) => x.file_uri !== item.file_uri);
    await base44.entities.ShiftNote.update(note.id, { evidence: next });
    onChanged?.();
  };

  return (
    <div className="bg-card border border-border rounded-xl p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black flex items-center gap-1.5"><Paperclip size={12} /> Evidence ({evidence.length})</p>
        <label className="cursor-pointer">
          <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-input bg-background hover:bg-accent text-[11px] font-bold">
            {uploading ? <Loader2 size={11} className="animate-spin" /> : <Paperclip size={11} />}
            {uploading ? "Uploading..." : "Attach file"}
          </span>
          <input type="file" className="hidden" onChange={upload} disabled={uploading} />
        </label>
      </div>

      {error && <p className="text-[11px] font-bold text-rose-600">{error}</p>}

      {evidence.length === 0 ? (
        <p className="text-[11px] text-muted-foreground italic">No evidence attached. Photos or documents are stored privately.</p>
      ) : (
        <div className="space-y-1.5">
          {evidence.map((item) => (
            <div key={item.file_uri} className="flex items-center justify-between gap-2 bg-secondary/40 rounded-lg px-2.5 py-1.5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold truncate">{item.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  {item.uploaded_by || "—"} · {formatDate((item.uploaded_at || "").slice(0, 10)) || "—"}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button size="sm" variant="outline" onClick={() => open(item)} disabled={opening === item.file_uri} className="rounded-lg text-[10px] font-bold h-6 px-2 gap-1">
                  {opening === item.file_uri ? <Loader2 size={10} className="animate-spin" /> : <ExternalLink size={10} />} Open
                </Button>
                <Button size="sm" variant="ghost" onClick={() => remove(item)} className="rounded-lg h-6 w-6 p-0 text-rose-600">
                  <Trash2 size={11} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}