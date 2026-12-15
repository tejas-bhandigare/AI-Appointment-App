import {
  FormFieldSchema,
  formFieldsArrayValidator,
} from "@/lib/form-schema";

export interface GeneratedFormDraft {
  title: string;
  description: string;
  suggestedIndustry: string;
  fields: FormFieldSchema[];
  provider: string;
  tokensUsed: number;
}

export interface BookingAssistantInput {
  businessName: string;
  industry: string;
  timezone: string;
  question: string;
  services: Array<{
    id: string;
    name: string;
    description: string | null;
    durationMin: number;
    priceCents: number;
    currency: string;
    cancellationPolicyHours: number;
    autoConfirm: boolean;
  }>;
  realSlotsPreview: Array<{
    dateStr: string;
    startUtc: string;
    customerTimeLabel: string;
    staffName: string;
    serviceId: string;
    serviceName: string;
  }>;
}

export interface BookingAssistantResult {
  reply: string;
  recommendedServiceIds: string[];
  suggestedSlots: BookingAssistantInput["realSlotsPreview"];
  provider: string;
  tokensUsed: number;
}

export interface BusinessMetricsSnapshot {
  businessName: string;
  totalAppointmentsThisMonth: number;
  totalAppointmentsAllTime: number;
  pendingCount: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  noShowCount: number;
  mostPopularService: { name: string; count: number } | null;
  busiestDays: Array<{ day: string; count: number }>;
  estimatedMonthlyRevenueCents: number;
  currency: string;
}

export interface BusinessAssistantResult {
  answer: string;
  dataHighlights: Array<{ label: string; value: string }>;
  provider: string;
  tokensUsed: number;
}

export interface IAIProvider {
  readonly providerId: string;
  generateForm(prompt: string, businessIndustry: string): Promise<GeneratedFormDraft>;
  answerBookingQuery(input: BookingAssistantInput): Promise<BookingAssistantResult>;
  answerBusinessInsights(
    question: string,
    snapshot: BusinessMetricsSnapshot
  ): Promise<BusinessAssistantResult>;
}

function estimateTokens(text: string): number {
  return Math.max(24, Math.ceil(text.length / 4));
}

function buildFieldId(prefix: string, idx: number): string {
  return `ai_${prefix}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Deterministic, provider-independent AI Engine (works offline/zero-key and acts as fallback).
 * Extracts structured FormFieldSchema[] from natural language, grounds customer Q&A strictly
 * in live slots, and answers owner metrics strictly from tenant DB snapshots.
 */
export class LocalStructuredAIProvider implements IAIProvider {
  readonly providerId = "local-structured-v1";

  async generateForm(prompt: string, businessIndustry: string): Promise<GeneratedFormDraft> {
    const lower = prompt.toLowerCase();
    const fields: FormFieldSchema[] = [];
    const seenKeys = new Set<string>();

    const pushUnique = (key: string, field: FormFieldSchema) => {
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      fields.push(field);
    };

    // Detect industry context
    let detectedIndustry = businessIndustry || "General";
    let title = "Custom Appointment Form";
    if (/fitness|gym|workout|trainer|pt|nutrition/.test(lower)) {
      detectedIndustry = "Fitness Trainers & Gyms";
      title = "Fitness Consultation Intake Form";
    } else if (/doctor|clinic|medical|patient|dental|therapy|health/.test(lower)) {
      detectedIndustry = "Healthcare Professionals";
      title = "Patient Appointment Intake Form";
    } else if (/salon|hair|spa|beauty|skin|nails|makeup/.test(lower)) {
      detectedIndustry = "Beauty Salons & Spas";
      title = "Salon & Styling Appointment Form";
    } else if (/consult|agency|legal|tax|audit|freelance|business/.test(lower)) {
      detectedIndustry = "Consultants & Freelancers";
      title = "Business Consultation Intake Form";
    } else if (/tutor|school|college|student|education|course|coaching/.test(lower)) {
      detectedIndustry = "Educational Institutions";
      title = "Educational Consultation Form";
    } else if (/repair|plumb|electric|car|auto|maintenance|appliance/.test(lower)) {
      detectedIndustry = "Repair & Maintenance Services";
      title = "Service & Repair Request Form";
    }

    // Extract specific requested fields from natural language
    if (/goal/.test(lower)) {
      pushUnique("goals", {
        id: buildFieldId("goals", fields.length),
        type: "multi_select",
        label: /fitness/.test(lower) ? "Fitness Goals" : "Primary Goals",
        description: "Select all goals that apply to your session",
        required: true,
        options: /fitness/.test(lower)
          ? [
              { id: "g1", label: "Weight Loss", value: "weight_loss" },
              { id: "g2", label: "Muscle Gain", value: "muscle_gain" },
              { id: "g3", label: "Mobility & Flexibility", value: "mobility" },
              { id: "g4", label: "Endurance & Stamina", value: "endurance" },
            ]
          : [
              { id: "g1", label: "Initial Assessment", value: "initial_assessment" },
              { id: "g2", label: "Ongoing Strategy", value: "ongoing_strategy" },
              { id: "g3", label: "Problem Resolution", value: "problem_resolution" },
            ],
      });
    }

    if (/weight/.test(lower)) {
      pushUnique("weight", {
        id: buildFieldId("weight", fields.length),
        type: "number",
        label: "Current Weight (kg)",
        description: "Used to personalize your program",
        placeholder: "70",
        required: true,
        validation: { min: 20, max: 350 },
      });
    }

    if (/height/.test(lower)) {
      pushUnique("height", {
        id: buildFieldId("height", fields.length),
        type: "number",
        label: "Height (cm)",
        placeholder: "172",
        required: true,
        validation: { min: 80, max: 260 },
      });
    }

    if (/age/.test(lower)) {
      pushUnique("age", {
        id: buildFieldId("age", fields.length),
        type: "number",
        label: "Age",
        placeholder: "28",
        required: true,
        validation: { min: 1, max: 120 },
      });
    }

    if (/experience/.test(lower)) {
      pushUnique("experience", {
        id: buildFieldId("exp", fields.length),
        type: "single_select",
        label: "Experience Level",
        required: true,
        options: [
          { id: "e1", label: "Beginner (0–6 months)", value: "beginner" },
          { id: "e2", label: "Intermediate (6–24 months)", value: "intermediate" },
          { id: "e3", label: "Advanced (2+ years)", value: "advanced" },
        ],
      });
    }

    if (/symptom|reason|issue|problem|challenge|brief|notes/.test(lower)) {
      pushUnique("details", {
        id: buildFieldId("details", fields.length),
        type: "long_text",
        label: /symptom/.test(lower)
          ? "Symptoms & Reason for Visit"
          : /issue|repair/.test(lower)
          ? "Issue Description"
          : "Details & Notes",
        description: "Provide helpful context prior to your appointment",
        placeholder: "Describe details here...",
        required: true,
        validation: { minLength: 5, maxLength: 1000 },
      });
    }

    if (/allerg|previous|before|history/.test(lower)) {
      pushUnique("yesno", {
        id: buildFieldId("yesno", fields.length),
        type: "yes_no",
        label: /allerg/.test(lower)
          ? "Do you have any known allergies?"
          : "Have you booked with us previously?",
        required: true,
      });
    }

    if (/budget|tier|package/.test(lower)) {
      pushUnique("budget", {
        id: buildFieldId("budget", fields.length),
        type: "dropdown",
        label: "Estimated Budget / Package",
        required: true,
        options: [
          { id: "b1", label: "Starter", value: "starter" },
          { id: "b2", label: "Standard", value: "standard" },
          { id: "b3", label: "Premium", value: "premium" },
        ],
      });
    }

    if (/company|organization|business name|device|model/.test(lower)) {
      pushUnique("short", {
        id: buildFieldId("short", fields.length),
        type: "short_text",
        label: /device|model/.test(lower) ? "Device / Model Name" : "Company / Organization",
        placeholder: "Enter name...",
        required: true,
      });
    }

    if (/email/.test(lower)) {
      pushUnique("email", {
        id: buildFieldId("email", fields.length),
        type: "email",
        label: "Contact Email",
        placeholder: "you@example.com",
        required: true,
      });
    }

    if (/phone|mobile|whatsapp|contact/.test(lower)) {
      pushUnique("phone", {
        id: buildFieldId("phone", fields.length),
        type: "phone",
        label: "Phone Number",
        placeholder: "+1 555 000 0000",
        required: true,
      });
    }

    if (/address|location|home|site/.test(lower)) {
      pushUnique("address", {
        id: buildFieldId("addr", fields.length),
        type: "address",
        label: "Service Address",
        placeholder: "Street, City, Postal Code",
        required: true,
      });
    }

    if (/photo|image|picture/.test(lower)) {
      pushUnique("image", {
        id: buildFieldId("img", fields.length),
        type: "image_upload",
        label: "Upload Reference Photo",
        required: false,
        validation: { maxFileSizeMb: 5, allowedTypes: ["image/png", "image/jpeg", "image/webp"] },
      });
    }

    if (/file|document|report|pdf|resume/.test(lower)) {
      pushUnique("file", {
        id: buildFieldId("file", fields.length),
        type: "file_upload",
        label: "Upload Supporting Document",
        required: false,
        validation: { maxFileSizeMb: 5, allowedTypes: [".pdf", ".doc", ".docx", ".txt"] },
      });
    }

    if (/date and time|datetime/.test(lower)) {
      pushUnique("datetime", {
        id: buildFieldId("dt", fields.length),
        type: "datetime",
        label: "Preferred Date & Time",
        required: false,
      });
    } else {
      if (/date/.test(lower)) {
        pushUnique("date", {
          id: buildFieldId("date", fields.length),
          type: "date",
          label: "Preferred Date",
          required: false,
        });
      }
      if (/time|slot/.test(lower)) {
        pushUnique("time", {
          id: buildFieldId("time", fields.length),
          type: "time",
          label: "Preferred Consultation Time",
          required: false,
        });
      }
    }

    if (/consent|agree|terms|policy/.test(lower)) {
      pushUnique("checkbox", {
        id: buildFieldId("chk", fields.length),
        type: "checkbox",
        label: "I confirm the provided information is accurate and agree to the booking policy.",
        required: true,
      });
    }

    // Fallback if prompt was very brief
    if (fields.length === 0) {
      fields.push(
        {
          id: buildFieldId("phone", 0),
          type: "phone",
          label: "Phone Number",
          placeholder: "+1 555 123 4567",
          required: true,
        },
        {
          id: buildFieldId("notes", 1),
          type: "long_text",
          label: "How can we help you?",
          placeholder: "Share your goals or requirements...",
          required: true,
        }
      );
    }

    const validated = formFieldsArrayValidator.parse(fields);
    const description = `AI-drafted intake form for ${detectedIndustry}. Review, customize, and publish when ready.`;

    return {
      title,
      description,
      suggestedIndustry: detectedIndustry,
      fields: validated,
      provider: this.providerId,
      tokensUsed: estimateTokens(prompt + JSON.stringify(validated)),
    };
  }

  async answerBookingQuery(input: BookingAssistantInput): Promise<BookingAssistantResult> {
    const q = input.question.toLowerCase();
    const matchingServices = input.services.filter(
      (s) =>
        q.includes(s.name.toLowerCase()) ||
        (s.description &&
          s.description
            .toLowerCase()
            .split(/\W+/)
            .some((word) => word.length > 4 && q.includes(word)))
    );

    const recommended =
      matchingServices.length > 0 ? matchingServices : input.services.slice(0, 3);

    const slotsToShow = input.realSlotsPreview.slice(0, 5);

    let reply = "";
    if (/cancel|resched|policy|refund/.test(q)) {
      const policies = input.services
        .map((s) => `${s.name}: ${s.cancellationPolicyHours}h advance notice`)
        .join("; ");
      reply = `Cancellation & rescheduling notice depends on the service (${policies}). You can manage upcoming bookings anytime from My Appointments.`;
    } else if (/price|cost|fee|how much/.test(q)) {
      const pricing = input.services
        .map(
          (s) =>
            `${s.name} (${s.durationMin}m): ${
              s.priceCents === 0 ? "Free" : `${(s.priceCents / 100).toFixed(2)} ${s.currency}`
            }`
        )
        .join(" · ");
      reply = `Here are the current service prices at ${input.businessName}: ${pricing}.`;
    } else if (/slot|avail|when|open|time|tomorrow|today|book/.test(q)) {
      if (slotsToShow.length === 0) {
        reply = `I checked live availability for ${input.businessName}, and there are currently no open slots in the upcoming window checked. Please try another date in Step 3.`;
      } else {
        const list = slotsToShow
          .map((s) => `${s.dateStr} at ${s.customerTimeLabel} (${s.serviceName} with ${s.staffName})`)
          .join("; ");
        reply = `Based on real-time availability, the next open slots are: ${list}. Select a service below or pick a slot to continue booking.`;
      }
    } else {
      const svcSummary = recommended
        .map(
          (s) =>
            `${s.name} (${s.durationMin} min, ${
              s.priceCents === 0 ? "Free" : `${(s.priceCents / 100).toFixed(2)} ${s.currency}`
            })`
        )
        .join(", ");
      reply =
        recommended.length > 0
          ? `${input.businessName} offers: ${svcSummary}. ${
              slotsToShow.length > 0
                ? `Next real open slot: ${slotsToShow[0].dateStr} at ${slotsToShow[0].customerTimeLabel}.`
                : "Select a service to view available dates."
            }`
          : `${input.businessName} currently has no active services listed.`;
    }

    return {
      reply,
      recommendedServiceIds: recommended.map((s) => s.id),
      suggestedSlots: slotsToShow,
      provider: this.providerId,
      tokensUsed: estimateTokens(input.question + reply),
    };
  }

  async answerBusinessInsights(
    question: string,
    s: BusinessMetricsSnapshot
  ): Promise<BusinessAssistantResult> {
    const q = question.toLowerCase();
    const topDay = s.busiestDays[0];

    let answer = "";
    if (/month|how many appointment|received|total/.test(q) && !/cancel|pending/.test(q)) {
      answer = `You received ${s.totalAppointmentsThisMonth} appointments this month (${s.totalAppointmentsAllTime} all-time), with ${s.confirmedCount} confirmed and ${s.completedCount} completed.`;
    } else if (/popular|most booked|top service/.test(q)) {
      answer = s.mostPopularService
        ? `Your most popular service is "${s.mostPopularService.name}" with ${s.mostPopularService.count} bookings.`
        : "There are no service bookings recorded yet to determine a top service.";
    } else if (/cancel/.test(q)) {
      answer = `${s.cancelledCount} appointments have been cancelled (${s.noShowCount} marked no-show) out of ${s.totalAppointmentsAllTime} total bookings.`;
    } else if (/day|busiest|highest/.test(q)) {
      answer = topDay
        ? `Your highest booking day is ${topDay.day} (${topDay.count} bookings).`
        : "Not enough booking history yet to identify peak weekdays.";
    } else if (/pending|approval|waiting/.test(q)) {
      answer = `You currently have ${s.pendingCount} pending appointment(s) awaiting confirmation.`;
    } else if (/revenue|earn|income/.test(q)) {
      answer = `Estimated revenue from non-cancelled bookings this month is ${(
        s.estimatedMonthlyRevenueCents / 100
      ).toFixed(2)} ${s.currency}.`;
    } else {
      answer = `${s.businessName} summary: ${s.totalAppointmentsThisMonth} bookings this month, ${s.pendingCount} pending, ${s.cancelledCount} cancelled${
        s.mostPopularService ? `, top service: ${s.mostPopularService.name}` : ""
      }${topDay ? `, busiest day: ${topDay.day}` : ""}.`;
    }

    return {
      answer,
      dataHighlights: [
        { label: "This Month", value: String(s.totalAppointmentsThisMonth) },
        { label: "Pending", value: String(s.pendingCount) },
        { label: "Cancelled", value: String(s.cancelledCount) },
        {
          label: "Top Service",
          value: s.mostPopularService ? s.mostPopularService.name : "N/A",
        },
      ],
      provider: this.providerId,
      tokensUsed: estimateTokens(question + answer),
    };
  }
}

/**
 * Optional Gemini REST Adapter — activated only when AI_PROVIDER=gemini and GEMINI_API_KEY is configured.
 * Automatically delegates & validates JSON schemas, falling back safely if network/key unavailable.
 */
class GeminiRestAIProvider implements IAIProvider {
  readonly providerId = "gemini-api";
  private fallback = new LocalStructuredAIProvider();

  constructor(private apiKey: string) {}

  async generateForm(prompt: string, businessIndustry: string): Promise<GeneratedFormDraft> {
    try {
      const systemInstruction =
        "Return ONLY valid JSON: { title, description, suggestedIndustry, fields: Array<{ id, type, label, description, required, placeholder, options?: [{id,label,value}], content? }> }. Allowed types: short_text, long_text, email, phone, number, dropdown, multi_select, single_select, date, time, datetime, file_upload, image_upload, checkbox, address, yes_no, instructions.";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${this.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `${systemInstruction}\nBusiness Industry: ${businessIndustry}\nPrompt: ${prompt}`,
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );
      if (!res.ok) throw new Error("Gemini API non-OK");
      const json = await res.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = JSON.parse(rawText);
      const validFields = formFieldsArrayValidator.parse(parsed.fields);
      return {
        title: String(parsed.title || "AI Generated Form"),
        description: String(parsed.description || ""),
        suggestedIndustry: String(parsed.suggestedIndustry || businessIndustry),
        fields: validFields,
        provider: this.providerId,
        tokensUsed: estimateTokens(prompt + rawText),
      };
    } catch {
      return this.fallback.generateForm(prompt, businessIndustry);
    }
  }

  answerBookingQuery(input: BookingAssistantInput) {
    return this.fallback.answerBookingQuery(input);
  }

  answerBusinessInsights(question: string, snapshot: BusinessMetricsSnapshot) {
    return this.fallback.answerBusinessInsights(question, snapshot);
  }
}

export function getAIProvider(): IAIProvider {
  const configured = (process.env.AI_PROVIDER || "local").toLowerCase();
  if (configured === "gemini" && process.env.GEMINI_API_KEY) {
    return new GeminiRestAIProvider(process.env.GEMINI_API_KEY);
  }
  return new LocalStructuredAIProvider();
}
