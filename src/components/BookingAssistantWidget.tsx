"use client";

import { useState } from "react";
import { Send, Sparkles } from "lucide-react";

interface SlotSuggestion {
  dateStr: string;
  startUtc: string;
  customerTimeLabel: string;
  staffName: string;
  serviceName: string;
}

export function BookingAssistantWidget({
  businessSlug,
  businessName,
  brandColor,
}: {
  businessSlug: string;
  businessName: string;
  brandColor: string;
}) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<string | null>(null);
  const [slots, setSlots] = useState<SlotSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  async function ask(q: string) {
    if (!q.trim()) return;
    setLoading(true);
    setQuestion("");
    try {
      const tz =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : "UTC";
      const res = await fetch("/api/ai/booking-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessSlug, question: q, customerTimezone: tz }),
      });
      const data = await res.json();
      if (res.ok) {
        setReply(data.reply);
        setSlots(data.suggestedSlots || []);
      } else {
        setReply(data.error || "Unable to answer right now.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white border border-purple-200 rounded-2xl p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Sparkles className="w-4 h-4 text-aiAccent" />
          <span className="font-semibold text-slate-900">AI Booking Assistant</span>
          <span className="text-slate-500">
            Ask about {businessName} services, policies, or real available slots
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="px-3 py-1 rounded-lg border border-purple-200 text-xs font-semibold text-aiAccent hover:bg-purple-50"
        >
          {open ? "Hide Assistant" : "Ask AI Assistant"}
        </button>
      </div>

      {open && (
        <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {[
              "What services do you offer?",
              "When are the next open slots?",
              "What is your cancellation policy?",
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => ask(chip)}
                className="px-2.5 py-1 rounded-full bg-purple-50 text-aiAccent hover:bg-purple-100"
              >
                {chip}
              </button>
            ))}
          </div>

          {reply && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="text-slate-800 leading-relaxed">{reply}</p>
              {slots.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {slots.map((s) => (
                    <span
                      key={s.startUtc + s.serviceName}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-medium"
                    >
                      {s.dateStr} · {s.customerTimeLabel} ({s.serviceName})
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
            className="flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about services, prices, or available times..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-white font-semibold disabled:opacity-50"
              style={{ backgroundColor: brandColor }}
            >
              <Send className="w-3.5 h-3.5" /> {loading ? "..." : "Ask"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
