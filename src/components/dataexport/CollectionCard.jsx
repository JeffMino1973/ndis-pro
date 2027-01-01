import React from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CollectionCard({ collection, loading, last, onExport }) {
  return (
    <div className="border border-border rounded-2xl p-4 space-y-3 bg-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-bold text-sm">{collection.label}</p>
          <p className="text-[10px] text-muted-foreground font-mono">{collection.name}</p>
          {last && (
            <p className="text-[10px] text-muted-foreground mt-1">
              Last exported: {last.count} records as {last.fmt.toUpperCase()} at {last.time}
            </p>
          )}
        </div>
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          className="flex-1 rounded-xl font-bold gap-1 text-xs"
          disabled={loading === "json"}
          onClick={() => onExport("json")}
        >
          {loading === "json" ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
          JSON
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="flex-1 rounded-xl font-bold gap-1 text-xs"
          disabled={loading === "csv"}
          onClick={() => onExport("csv")}
        >
          {loading === "csv" ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
          CSV
        </Button>
      </div>
    </div>
  );
}