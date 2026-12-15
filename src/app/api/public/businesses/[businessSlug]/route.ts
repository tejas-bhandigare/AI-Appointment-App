import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseSchemaJson } from "@/lib/form-schema";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ businessSlug: string }> }
) {
  const { businessSlug } = await context.params;
  const business = await prisma.business.findUnique({
    where: { slug: businessSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      industry: true,
      timezone: true,
      currency: true,
      description: true,
      address: true,
      phone: true,
      brandColor: true,
      status: true,
      staff: {
        where: { inviteStatus: "ACTIVE" },
        select: {
          id: true,
          title: true,
          user: { select: { name: true } },
        },
      },
      services: {
        where: { isActive: true },
        include: {
          form: {
            select: {
              id: true,
              title: true,
              description: true,
              slug: true,
              version: true,
              isPublished: true,
              schemaJson: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!business || business.status === "SUSPENDED") {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  return NextResponse.json({
    business: {
      ...business,
      services: business.services.map((s) => ({
        ...s,
        form: s.form
          ? {
              ...s.form,
              fields: parseSchemaJson(s.form.schemaJson),
            }
          : null,
      })),
    },
  });
}
