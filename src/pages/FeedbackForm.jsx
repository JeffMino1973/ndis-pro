import { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { MessageSquareHeart, Loader2, CheckCircle2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const TYPES = ["Compliment", "Suggestion", "Complaint", "Concern"];
const SOURCES = ["Participant", "Family / Carer", "Staff", "Other"];

export default function FeedbackForm() {
  const [form, setForm] = useState({ feedback_type: "Compliment", source: "Participant", name: "", email: "", phone: "", participant_name: "", message: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const set = (f, v) => setForm((p) => ({ ...p, [f]: v }));

  const submit = async () => {
    if (!form.message.trim()) { setError("Please write your feedback."); return; }
    setError("");
    setSending(true);
    try {
      await base44.entities.Feedback.create({
        ...form,
        message: form.message.trim(),
        submitted_at: new Date().toISOString(),
        status: "New",
      });
      setSent(true);
    } catch {
      setError("Could not send your feedback — please try again.");
    }
    setSending(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4">
      <div className="max-w-xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-slate-900 mb-6">
          <ArrowLeft size={16} /> Back to website
        </Link>
        <div className="bg-white border border-slate-200 rounded-2xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 flex items-center justify-center"><MessageSquareHeart size={22} className="text-slate-700" /></div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">Have Your Say</h1>
              <p className="text-sm text-slate-500">Feedback, compliments, suggestions or concerns</p>
            </div>
          </div>

          {sent ? (
            <div className="text-center py-10">
              <CheckCircle2 size={44} className="mx-auto text-emerald-600 mb-3" />
              <p className="font-black text-lg text-slate-900">Thank you — your feedback has been received.</p>
              <p className="text-sm text-slate-500 mt-1">Our team reviews every message and will follow up if you left contact details.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Type of feedback</Label>
                  <select value={form.feedback_type} onChange={(e) => set("feedback_type", e.target.value)} className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm mt-1">
                    {TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <Label>You are a</Label>
                  <select value={form.source} onChange={(e) => set("source", e.target.value)} className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm mt-1">
                    {SOURCES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Name (optional)</Label><Input value={form.name} onChange={(e) => set("name", e.target.value)} /></div>
                <div><Label>Email (optional)</Label><Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></div>
              </div>
              <div><Label>Phone (optional)</Label><Input value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
              <div>
                <Label>Your message</Label>
                <Textarea value={form.message} onChange={(e) => set("message", e.target.value)} className="h-28 mt-1" placeholder="Tell us what went well, what could improve, or what you are concerned about..." />
              </div>
              {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
              <Button onClick={submit} disabled={sending} className="w-full rounded-xl font-bold h-11">
                {sending ? <Loader2 size={16} className="animate-spin" /> : "Send Feedback"}
              </Button>
              <p className="text-[11px] text-slate-400 text-center">Your message is kept private to our management team.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}