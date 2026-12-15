import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError } from "@/lib/tenant";
import { publicSubmissionSchema } from "@/lib/phase3-validation";
import { submitPublicFormResponse } from "@/services/form.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ businessSlug: string; formSlug: string }> }
) {
  try {
    const { businessSlug, formSlug } = await context.params;
    const body = await req.json();
    const parsed = publicSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid form submission" },
        { status: 400 }
      );
    }

    const user = await getSessionUser();
    const result = await submitPublicFormResponse(
      businessSlug,
      formSlug,
      parsed.data,
      user?.id ?? null
    );

    if (!result.ok) {
      return NextResponse.json(
        {
          error: "Please fix the highlighted form fields.",
          fieldErrors: result.fieldErrors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { submitted: true, submissionId: result.submission.id },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
