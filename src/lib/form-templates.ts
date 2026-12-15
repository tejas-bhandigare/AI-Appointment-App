import { FormFieldSchema } from "./form-schema";

export interface AppointmentFormTemplate {
  id: string;
  name: string;
  industry: string;
  description: string;
  recommendedDurationMin: number;
  recommendedPriceCents: number;
  fields: FormFieldSchema[];
}

export const APPOINTMENT_TEMPLATES: AppointmentFormTemplate[] = [
  {
    id: "doctor-appointments",
    name: "Doctor Appointments",
    industry: "Healthcare Professionals",
    description: "Patient intake with symptoms, allergies, medical history, and report upload.",
    recommendedDurationMin: 30,
    recommendedPriceCents: 6000,
    fields: [
      {
        id: "doc_notice",
        type: "instructions",
        label: "Pre-Visit Instructions",
        required: false,
        content: "For medical emergencies, call emergency services immediately. Please bring prior prescriptions or upload recent lab reports below.",
      },
      {
        id: "doc_phone",
        type: "phone",
        label: "Patient Phone Number",
        description: "Used for urgent appointment updates",
        required: true,
        placeholder: "+1 555 234 5678",
      },
      {
        id: "doc_visit_type",
        type: "single_select",
        label: "Visit Type",
        required: true,
        options: [
          { id: "vt1", label: "New Patient Consultation", value: "new_patient" },
          { id: "vt2", label: "Follow-up Visit", value: "follow_up" },
          { id: "vt3", label: "Telehealth Video Visit", value: "telehealth" },
        ],
      },
      {
        id: "doc_symptoms",
        type: "long_text",
        label: "Primary Symptoms & Reason for Visit",
        description: "Include duration and severity",
        required: true,
        placeholder: "Describe symptoms...",
        validation: { minLength: 5, maxLength: 1000 },
      },
      {
        id: "doc_allergies",
        type: "yes_no",
        label: "Do you have any known medication allergies?",
        required: true,
      },
      {
        id: "doc_reports",
        type: "file_upload",
        label: "Upload Recent Lab Reports (Optional)",
        required: false,
        validation: { maxFileSizeMb: 5, allowedTypes: [".pdf", ".png", ".jpg"] },
      },
      {
        id: "doc_consent",
        type: "checkbox",
        label: "I confirm the medical intake details provided are accurate.",
        required: true,
      },
    ],
  },
  {
    id: "salon-appointments",
    name: "Salon Appointments",
    industry: "Beauty Salons & Spas",
    description: "Hair/skin styling intake with service preferences and inspiration photo upload.",
    recommendedDurationMin: 60,
    recommendedPriceCents: 7500,
    fields: [
      {
        id: "sal_phone",
        type: "phone",
        label: "Mobile Number",
        required: true,
        placeholder: "+1 555 888 9999",
      },
      {
        id: "sal_hair_type",
        type: "dropdown",
        label: "Hair / Skin Type",
        required: true,
        options: [
          { id: "sh1", label: "Straight / Normal", value: "straight_normal" },
          { id: "sh2", label: "Wavy / Combination", value: "wavy_combo" },
          { id: "sh3", label: "Curly / Dry", value: "curly_dry" },
          { id: "sh4", label: "Coily / Sensitive", value: "coily_sensitive" },
        ],
      },
      {
        id: "sal_addons",
        type: "multi_select",
        label: "Optional Add-on Treatments",
        required: false,
        options: [
          { id: "sa1", label: "Deep Conditioning Mask", value: "conditioning" },
          { id: "sa2", label: "Scalp Massage", value: "scalp_massage" },
          { id: "sa3", label: "Blowout & Styling", value: "blowout" },
        ],
      },
      {
        id: "sal_ref_img",
        type: "image_upload",
        label: "Reference Style Photo",
        description: "Upload a look you'd like to achieve",
        required: false,
        validation: { maxFileSizeMb: 5, allowedTypes: ["image/png", "image/jpeg", "image/webp"] },
      },
      {
        id: "sal_chemical",
        type: "yes_no",
        label: "Have you had chemical color/keratin treatment in the last 6 months?",
        required: true,
      },
    ],
  },
  {
    id: "fitness-consultations",
    name: "Fitness Consultations",
    industry: "Fitness Trainers & Gyms",
    description: "Collect fitness goals, height/weight metrics, experience level, and preferred time.",
    recommendedDurationMin: 45,
    recommendedPriceCents: 4900,
    fields: [
      {
        id: "fit_goals",
        type: "multi_select",
        label: "Fitness Goals",
        description: "Select all areas you want to focus on",
        required: true,
        options: [
          { id: "fg1", label: "Weight Loss", value: "weight_loss" },
          { id: "fg2", label: "Muscle Gain", value: "muscle_gain" },
          { id: "fg3", label: "Mobility & Flexibility", value: "mobility" },
          { id: "fg4", label: "Endurance & Conditioning", value: "endurance" },
        ],
      },
      {
        id: "fit_weight",
        type: "number",
        label: "Current Weight (kg)",
        required: true,
        placeholder: "72",
        validation: { min: 25, max: 300 },
      },
      {
        id: "fit_height",
        type: "number",
        label: "Height (cm)",
        required: true,
        placeholder: "175",
        validation: { min: 90, max: 250 },
      },
      {
        id: "fit_exp",
        type: "single_select",
        label: "Training Experience Level",
        required: true,
        options: [
          { id: "fe1", label: "Beginner (0–6 months)", value: "beginner" },
          { id: "fe2", label: "Intermediate (6–24 months)", value: "intermediate" },
          { id: "fe3", label: "Advanced (2+ years)", value: "advanced" },
        ],
      },
      {
        id: "fit_pref_time",
        type: "time",
        label: "Preferred Consultation Time",
        required: false,
      },
    ],
  },
  {
    id: "business-consultations",
    name: "Business Consultations",
    industry: "Consultants & Freelancers",
    description: "Qualify leads with company name, budget tier, project brief, and document upload.",
    recommendedDurationMin: 45,
    recommendedPriceCents: 10000,
    fields: [
      {
        id: "biz_company",
        type: "short_text",
        label: "Company / Organization Name",
        required: true,
        placeholder: "Acme Corp",
      },
      {
        id: "biz_budget",
        type: "dropdown",
        label: "Estimated Project Budget",
        required: true,
        options: [
          { id: "bb1", label: "Under $2,500", value: "under_2500" },
          { id: "bb2", label: "$2,500 – $10,000", value: "2500_10000" },
          { id: "bb3", label: "$10,000+", value: "over_10000" },
        ],
      },
      {
        id: "biz_scope",
        type: "long_text",
        label: "Objectives & Challenges",
        required: true,
        placeholder: "Outline what you want to solve during our call...",
      },
      {
        id: "biz_brief",
        type: "file_upload",
        label: "Attach RFP or Pitch Deck (Optional)",
        required: false,
      },
    ],
  },
  {
    id: "educational-consultations",
    name: "Educational Consultations",
    industry: "Educational Institutions",
    description: "Student counseling & tutoring intake with grade level, subject focus, and target date.",
    recommendedDurationMin: 30,
    recommendedPriceCents: 3500,
    fields: [
      {
        id: "edu_level",
        type: "dropdown",
        label: "Academic Grade / Program Level",
        required: true,
        options: [
          { id: "el1", label: "High School", value: "high_school" },
          { id: "el2", label: "Undergraduate", value: "undergrad" },
          { id: "el3", label: "Postgraduate / Test Prep", value: "postgrad" },
          { id: "el4", label: "Professional Certification", value: "certification" },
        ],
      },
      {
        id: "edu_subjects",
        type: "multi_select",
        label: "Subjects / Topics of Interest",
        required: true,
        options: [
          { id: "es1", label: "Mathematics", value: "math" },
          { id: "es2", label: "Computer Science", value: "cs" },
          { id: "es3", label: "Sciences", value: "science" },
          { id: "es4", label: "Admissions Counseling", value: "admissions" },
        ],
      },
      {
        id: "edu_exam_date",
        type: "date",
        label: "Target Exam or Admission Date",
        required: false,
      },
      {
        id: "edu_parent_phone",
        type: "phone",
        label: "Student or Guardian Phone",
        required: true,
        placeholder: "+1 555 400 1212",
      },
    ],
  },
  {
    id: "general-appointments",
    name: "General Appointments",
    industry: "Other Appointment Businesses",
    description: "Clean universal intake with contact details, preferred slot, address, and notes.",
    recommendedDurationMin: 30,
    recommendedPriceCents: 0,
    fields: [
      {
        id: "gen_phone",
        type: "phone",
        label: "Phone Number",
        required: true,
        placeholder: "+1 555 123 4567",
      },
      {
        id: "gen_datetime",
        type: "datetime",
        label: "Preferred Date & Time",
        required: false,
      },
      {
        id: "gen_address",
        type: "address",
        label: "Service Address (if applicable)",
        required: false,
        placeholder: "123 Main St, City",
      },
      {
        id: "gen_notes",
        type: "long_text",
        label: "Additional Notes",
        required: false,
        placeholder: "Anything else we should know before your appointment?",
      },
    ],
  },
];
