"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { getWorkspaceNavItems } from "@/lib/nav-config";
import { FormFieldSchema } from "@/lib/form-schema";
import { Bot, Lightbulb, Send, Sparkles, Zap } from "lucide-react";

interface GeneratedDraft {
  title: string;
  description: string;
  suggestedIndustry: string;
  fields: FormFieldSchema[];
  provider: string;
  tokensUsed: number;
}

interface RecommendationItem {
  id: string;
  category: string;
  title: string;
  detail: string;
  priority: "high" | "medium" | "low";
}

interface AutomationRule {
  smartRemindersEnabled: boolean;
  reminderHoursBefore: number;
  autoFollowUpEnabled: boolean;
  followUpDelayHours: number;
  reengagementEnabled: boolean;
  reengagementDaysInactive: number;
  suggestedSlotsEnabled: boolean;
}

interface UsageSummary {
  tier: string;
  usedThisMonth: number;
  monthlyLimit: number;
  totalTokens: number;
}

const EXAMPLE_PROMPTS = [
  "I run a fitness studio. I need an appointment form where customers can select their fitness goals, current weight, height, experience level and preferred consultation time.",
  "I run a dental clinic. Need a patient form with phone number, visit reason, known allergies yes/no, recent lab report upload, and consent checkbox.",
  "I am a hair salon owner. Customers should share mobile number, hair type dropdown, optional reference photo upload, and preferred date.",
];

const QUICK_BUSINESS_QUESTIONS = [
  "How many appointments did I receive this month?",
  "Which service is most popular?",
  "How many customers cancelled?",
  "Which days have the highest bookings?",
  "How many appointments are pending?",
];

export default function AIAssistantPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
    ownedBusiness?: { name: string } | null;
  } | null>(null);
  const [tab, setTab] = useState<"generator" | "insights" | "recommendations" | "automation">(
    "generator"
  );
  const [loading, setLoading] = useState(true);

  // Form generator
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPTS[0]);
  const [generating, setGenerating] = useState(false);
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  // Business Q&A
  const [question, setQuestion] = useState("");
  const [qaHistory, setQaHistory] = useState<
    Array<{ q: string; a: string; highlights?: Array<{ label: string; value: string }> }>
  >([]);
  const [asking, setAsking] = useState(false);

  // Recommendations & Automation
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [rule, setRule] = useState<AutomationRule | null>(null);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [autoMsg, setAutoMsg] = useState<string | null>(null);

  async function loadExtras() {
    const [recRes, autRes] = await Promise.all([
      fetch("/api/ai/recommendations"),
      fetch("/api/ai/automation"),
    ]);
    if (recRes.ok) setRecommendations((await recRes.json()).recommendations || []);
    if (autRes.ok) {
      const d = await autRes.json();
      setRule(d.rule);
      setUsage(d.usage);
    }
  }

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          router.push("/login");
          return;
        }
        const { user: u } = await res.json();
        if (u.role !== "BUSINESS_OWNER") {
          router.push("/dashboard");
          return;
        }
        setUser(u);
        await loadExtras();
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function handleGenerate(saveAsDraft: boolean) {
    setGenerating(true);
    setGenError(null);
    try {
      const res = await fetch("/api/ai/generate-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, saveAsDraft }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGenError(data.error || "AI generation failed");
        return;
      }
      setDraft(data.draft);
      await loadExtras();
      if (saveAsDraft && data.savedForm?.id) {
        router.push(`/forms/${data.savedForm.id}`);
      }
    } finally {
      setGenerating(false);
    }
  }

  async function handleAskBusiness(qText: string) {
    if (!qText.trim()) return;
    setAsking(true);
    setQuestion("");
    try {
      const res = await fetch("/api/ai/business-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: qText }),
      });
      const data = await res.json();
      if (res.ok) {
        setQaHistory((prev) => [
          ...prev,
          { q: qText, a: data.answer, highlights: data.dataHighlights },
        ]);
        await loadExtras();
      } else {
        setQaHistory((prev) => [
          ...prev,
          { q: qText, a: data.error || "Unable to answer right now." },
        ]);
      }
    } finally {
      setAsking(false);
    }
  }

  async function saveAutomation() {
    if (!rule) return;
    setAutoMsg(null);
    const res = await fetch("/api/ai/automation", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rule),
    });
    if (res.ok) setAutoMsg("AI automation settings saved.");
  }

  async function runSweepNow() {
    setAutoMsg(null);
    const res = await fetch("/api/ai/automation", { method: "POST" });
    if (res.ok) {
      const d = await res.json();
      setAutoMsg(
        `Automation sweep completed: ${d.remindersSent} reminders, ${d.followUpsSent} follow-ups, ${d.reengagementsSent} re-engagement emails.`
      );
    }
  }

  if (loading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading AI Assistant...</div>;
  }

  return (
    <AppShell
      user={user}
      brandName={user.ownedBusiness?.name || "Workspace"}
      brandSubtitle="AI Form Generator, Insights & Automation"
      navItems={getWorkspaceNavItems(user.role)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-aiAccent" /> AI Assistant
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Generate editable appointment form schemas from plain English, ask live operational questions, and optimize availability.
          </p>
        </div>
        {usage && (
          <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs">
            <span className="text-slate-500">Monthly AI Quota ({usage.tier}): </span>
            <strong className="tabular-nums text-slate-900">
              {usage.usedThisMonth} / {usage.monthlyLimit}
            </strong>
          </div>
        )}
      </div>

      {/* Mode Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
        {[
          ["generator", "✨ AI Form Generator"],
          ["insights", "Business Insights Q&A"],
          ["recommendations", `Recommendations (${recommendations.length})`],
          ["automation", "AI Automation & Usage"],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as typeof tab)}
            className={`px-3.5 py-2 rounded-xl border font-semibold whitespace-nowrap ${
              tab === k
                ? "bg-aiAccent text-white border-aiAccent"
                : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: AI FORM GENERATOR */}
      {tab === "generator" && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="text-sm font-bold text-slate-900">
              Describe Your Appointment Form in Natural Language
            </div>
            <textarea
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your business and what customer fields you want..."
              className="w-full p-3 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-aiAccent"
            />
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500">
                Try an Example Prompt:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PROMPTS.map((ex, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPrompt(ex)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-purple-50 text-[11px] text-slate-700"
                  >
                    Example {i + 1}
                  </button>
                ))}
              </div>
            </div>

            {genError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {genError}
              </div>
            )}

            <button
              type="button"
              disabled={generating}
              onClick={() => handleGenerate(false)}
              className="w-full py-2.5 rounded-xl bg-aiAccent text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {generating ? "Generating Form Schema..." : "Generate Structured Form Preview"}
            </button>
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
            {!draft ? (
              <div className="py-14 text-center text-xs text-slate-500 space-y-2">
                <Bot className="w-8 h-8 text-aiAccent mx-auto opacity-70" />
                <div>
                  Click &ldquo;Generate Structured Form Preview&rdquo; to inspect recommended fields before opening in the Form Builder.
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{draft.title}</div>
                    <div className="text-xs text-slate-500">{draft.description}</div>
                  </div>
                  <StatusBadge label="Draft · Approval Required" tone="warning" />
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {draft.fields.map((f, idx) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {idx + 1}. {f.label}
                          {f.required && <span className="text-rose-500 ml-1">*</span>}
                        </span>
                        {f.options && (
                          <div className="text-[11px] text-slate-500">
                            Options: {f.options.map((o) => o.label).join(", ")}
                          </div>
                        )}
                      </div>
                      <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px]">
                        {f.type}
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={generating}
                  onClick={() => handleGenerate(true)}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  Save as Unpublished Draft & Open in Form Builder →
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BUSINESS INSIGHTS Q&A */}
      {tab === "insights" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_BUSINESS_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleAskBusiness(q)}
                className="px-3 py-1.5 rounded-full bg-indigo-50 text-primary text-xs font-medium hover:bg-indigo-100"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="space-y-3 max-h-80 overflow-y-auto">
            {qaHistory.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Ask any question about your appointments, cancellations, popular services, or busiest days. Answers use live tenant data only.
              </div>
            ) : (
              qaHistory.map((item, i) => (
                <div key={i} className="space-y-2">
                  <div className="text-xs font-semibold text-slate-900 bg-slate-100 p-3 rounded-xl">
                    You: {item.q}
                  </div>
                  <div className="text-xs text-slate-800 bg-purple-50/70 border border-purple-200 p-3.5 rounded-xl space-y-2">
                    <div>{item.a}</div>
                    {item.highlights && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        {item.highlights.map((h) => (
                          <div
                            key={h.label}
                            className="p-2 rounded-lg bg-white border border-purple-100"
                          >
                            <div className="text-[10px] text-slate-500">{h.label}</div>
                            <div className="font-bold text-slate-900">{h.value}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskBusiness(question);
            }}
            className="flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about your business performance..."
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-200"
            />
            <button
              type="submit"
              disabled={asking}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-aiAccent text-white text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" /> Ask AI
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: AI RECOMMENDATIONS */}
      {tab === "recommendations" && (
        <div className="grid md:grid-cols-2 gap-4">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-aiAccent">
                  <Lightbulb className="w-4 h-4" /> {rec.category}
                </span>
                <StatusBadge
                  label={rec.priority.toUpperCase()}
                  tone={
                    rec.priority === "high"
                      ? "danger"
                      : rec.priority === "medium"
                      ? "warning"
                      : "neutral"
                  }
                />
              </div>
              <h3 className="text-sm font-bold text-slate-900">{rec.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{rec.detail}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: AI AUTOMATION & USAGE */}
      {tab === "automation" && rule && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-aiAccent" /> Smart Automation Controls
              </h2>
              <p className="text-slate-500">
                Configure smart reminders, automated follow-ups, customer re-engagement, and suggested slots.
              </p>
            </div>
            <button
              onClick={runSweepNow}
              className="px-3.5 py-2 rounded-lg border border-slate-200 font-semibold hover:bg-slate-50"
            >
              Run Automation Sweep Now
            </button>
          </div>

          {autoMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
              {autoMsg}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold text-slate-900">Smart Appointment Reminders</div>
                <div className="text-slate-500 mt-0.5">
                  Send automated reminders {rule.reminderHoursBefore}h before confirmed slots.
                </div>
              </div>
              <input
                type="checkbox"
                checked={rule.smartRemindersEnabled}
                onChange={(e) =>
                  setRule({ ...rule, smartRemindersEnabled: e.target.checked })
                }
              />
            </label>

            <label className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold text-slate-900">Automated Post-Visit Follow-Ups</div>
                <div className="text-slate-500 mt-0.5">
                  Send feedback & re-booking link after appointments are marked Completed.
                </div>
              </div>
              <input
                type="checkbox"
                checked={rule.autoFollowUpEnabled}
                onChange={(e) =>
                  setRule({ ...rule, autoFollowUpEnabled: e.target.checked })
                }
              />
            </label>

            <label className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold text-slate-900">Customer Re-Engagement</div>
                <div className="text-slate-500 mt-0.5">
                  Re-engage inactive customers after {rule.reengagementDaysInactive} days.
                </div>
              </div>
              <input
                type="checkbox"
                checked={rule.reengagementEnabled}
                onChange={(e) =>
                  setRule({ ...rule, reengagementEnabled: e.target.checked })
                }
              />
            </label>

            <label className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold text-slate-900">Suggested Appointment Slots</div>
                <div className="text-slate-500 mt-0.5">
                  Enable AI Booking Assistant to recommend live open slots to customers.
                </div>
              </div>
              <input
                type="checkbox"
                checked={rule.suggestedSlotsEnabled}
                onChange={(e) =>
                  setRule({ ...rule, suggestedSlotsEnabled: e.target.checked })
                }
              />
            </label>
          </div>

          <button
            onClick={saveAutomation}
            className="px-5 py-2 rounded-xl bg-aiAccent text-white font-semibold"
          >
            Save Automation Settings
          </button>
        </div>
      )}
    </AppShell>
  );
}
