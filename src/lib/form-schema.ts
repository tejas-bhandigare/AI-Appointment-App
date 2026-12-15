import { z } from "zod";

export const FORM_FIELD_TYPES = [
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "dropdown",
  "multi_select",
  "single_select",
  "date",
  "time",
  "datetime",
  "file_upload",
  "image_upload",
  "checkbox",
  "address",
  "yes_no",
  "instructions",
] as const;

export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export interface FieldOption {
  id: string;
  label: string;
  value: string;
}

export interface FieldValidationRules {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  patternMessage?: string;
  maxFileSizeMb?: number;
  allowedTypes?: string[];
}

export interface FormFieldSchema {
  id: string;
  type: FormFieldType;
  label: string;
  description?: string;
  required: boolean;
  placeholder?: string;
  validation?: FieldValidationRules;
  options?: FieldOption[];
  content?: string; // Used by "instructions"
}

export const FIELD_PALETTE_META: Array<{
  type: FormFieldType;
  label: string;
  category: "Text & Contact" | "Choices & Logic" | "Date & Media" | "Layout";
  defaultLabel: string;
  defaultPlaceholder?: string;
  supportsOptions?: boolean;
}> = [
  { type: "short_text", label: "Short Text", category: "Text & Contact", defaultLabel: "Short Answer", defaultPlaceholder: "Enter text..." },
  { type: "long_text", label: "Long Text", category: "Text & Contact", defaultLabel: "Detailed Notes", defaultPlaceholder: "Describe details..." },
  { type: "email", label: "Email", category: "Text & Contact", defaultLabel: "Email Address", defaultPlaceholder: "you@example.com" },
  { type: "phone", label: "Phone Number", category: "Text & Contact", defaultLabel: "Phone Number", defaultPlaceholder: "+1 555 000 0000" },
  { type: "number", label: "Number", category: "Text & Contact", defaultLabel: "Numeric Value", defaultPlaceholder: "0" },
  { type: "address", label: "Address", category: "Text & Contact", defaultLabel: "Address", defaultPlaceholder: "Street, City, Postal Code" },
  { type: "dropdown", label: "Dropdown", category: "Choices & Logic", defaultLabel: "Select Option", supportsOptions: true },
  { type: "multi_select", label: "Multiple Selection", category: "Choices & Logic", defaultLabel: "Choose All That Apply", supportsOptions: true },
  { type: "single_select", label: "Single Selection", category: "Choices & Logic", defaultLabel: "Choose One", supportsOptions: true },
  { type: "checkbox", label: "Checkbox", category: "Choices & Logic", defaultLabel: "I agree to the terms & policy" },
  { type: "yes_no", label: "Yes / No Question", category: "Choices & Logic", defaultLabel: "Have you visited us before?" },
  { type: "date", label: "Date", category: "Date & Media", defaultLabel: "Preferred Date" },
  { type: "time", label: "Time", category: "Date & Media", defaultLabel: "Preferred Time" },
  { type: "datetime", label: "Date and Time", category: "Date & Media", defaultLabel: "Preferred Date & Time" },
  { type: "file_upload", label: "File Upload", category: "Date & Media", defaultLabel: "Upload Document (PDF/DOC)" },
  { type: "image_upload", label: "Image Upload", category: "Date & Media", defaultLabel: "Upload Reference Photo" },
  { type: "instructions", label: "Custom Instructions", category: "Layout", defaultLabel: "Important Preparation Notes" },
];

export const fieldOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
  value: z.string().min(1).max(120),
});

export const fieldValidationSchema = z
  .object({
    minLength: z.number().int().min(0).max(5000).optional(),
    maxLength: z.number().int().min(1).max(10000).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    pattern: z.string().max(300).optional(),
    patternMessage: z.string().max(200).optional(),
    maxFileSizeMb: z.number().min(1).max(25).optional(),
    allowedTypes: z.array(z.string()).optional(),
  })
  .optional();

export const formFieldSchemaValidator = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(FORM_FIELD_TYPES),
  label: z.string().trim().min(1, "Field name is required").max(160),
  description: z.string().max(400).optional(),
  required: z.boolean(),
  placeholder: z.string().max(200).optional(),
  validation: fieldValidationSchema,
  options: z.array(fieldOptionSchema).optional(),
  content: z.string().max(2000).optional(),
});

export const formFieldsArrayValidator = z.array(formFieldSchemaValidator).max(100);

export function createDefaultField(type: FormFieldType, uid: string): FormFieldSchema {
  const meta = FIELD_PALETTE_META.find((m) => m.type === type)!;
  const field: FormFieldSchema = {
    id: uid,
    type,
    label: meta.defaultLabel,
    description: "",
    required: type !== "instructions",
    placeholder: meta.defaultPlaceholder || "",
    validation: {},
  };

  if (meta.supportsOptions) {
    field.options = [
      { id: `${uid}_opt1`, label: "Option 1", value: "option_1" },
      { id: `${uid}_opt2`, label: "Option 2", value: "option_2" },
    ];
  }
  if (type === "instructions") {
    field.required = false;
    field.content = "Please arrive 10 minutes before your scheduled appointment.";
  }
  if (type === "file_upload") {
    field.validation = { maxFileSizeMb: 5, allowedTypes: [".pdf", ".doc", ".docx", ".txt"] };
  }
  if (type === "image_upload") {
    field.validation = { maxFileSizeMb: 5, allowedTypes: ["image/png", "image/jpeg", "image/webp"] };
  }
  return field;
}

export function parseSchemaJson(raw: string): FormFieldSchema[] {
  try {
    const parsed = JSON.parse(raw);
    const result = formFieldsArrayValidator.safeParse(parsed);
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

export interface UploadedFileValue {
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * Validates customer form responses against any dynamic FormFieldSchema[] definition.
 * Returns field-level errors keyed by field.id.
 */
export function validateFormResponses(
  fields: FormFieldSchema[],
  responses: Record<string, unknown>
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    if (field.type === "instructions") continue;

    const val = responses[field.id];
    const isEmpty =
      val === undefined ||
      val === null ||
      val === "" ||
      (Array.isArray(val) && val.length === 0) ||
      (field.type === "checkbox" && val === false);

    if (field.required && isEmpty) {
      errors[field.id] = `${field.label} is required`;
      continue;
    }

    if (val === undefined || val === null || val === "") continue;

    const rules = field.validation;

    if (field.type === "email" && typeof val === "string") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        errors[field.id] = "Enter a valid email address";
      }
    }

    if (field.type === "phone" && typeof val === "string") {
      if (!/^[+\d\s\-()]{7,20}$/.test(val)) {
        errors[field.id] = "Enter a valid phone number";
      }
    }

    if (
      (field.type === "short_text" || field.type === "long_text" || field.type === "address") &&
      typeof val === "string"
    ) {
      if (rules?.minLength !== undefined && val.length < rules.minLength) {
        errors[field.id] = `Must be at least ${rules.minLength} characters`;
      } else if (rules?.maxLength !== undefined && val.length > rules.maxLength) {
        errors[field.id] = `Must be at most ${rules.maxLength} characters`;
      } else if (rules?.pattern) {
        try {
          const regex = new RegExp(rules.pattern);
          if (!regex.test(val)) {
            errors[field.id] = rules.patternMessage || "Invalid format";
          }
        } catch {
          // Ignore malformed regex defined by user
        }
      }
    }

    if (field.type === "number") {
      const num = typeof val === "number" ? val : Number(val);
      if (Number.isNaN(num)) {
        errors[field.id] = "Must be a valid number";
      } else {
        if (rules?.min !== undefined && num < rules.min) {
          errors[field.id] = `Minimum allowed value is ${rules.min}`;
        }
        if (rules?.max !== undefined && num > rules.max) {
          errors[field.id] = `Maximum allowed value is ${rules.max}`;
        }
      }
    }

    if ((field.type === "dropdown" || field.type === "single_select") && field.options?.length) {
      const allowed = new Set(field.options.map((o) => o.value));
      if (typeof val !== "string" || !allowed.has(val)) {
        errors[field.id] = "Select a valid option";
      }
    }

    if (field.type === "multi_select" && field.options?.length) {
      const allowed = new Set(field.options.map((o) => o.value));
      if (!Array.isArray(val) || val.some((v) => typeof v !== "string" || !allowed.has(v))) {
        errors[field.id] = "Invalid selection option";
      }
    }

    if (field.type === "yes_no") {
      if (val !== "yes" && val !== "no") {
        errors[field.id] = "Please choose Yes or No";
      }
    }
  }

  return errors;
}
