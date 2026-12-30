import { NextResponse } from "next/server";
import { requireApiEmail } from "@/lib/auth";
import { getTaxonomies } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { error } = await requireApiEmail();
  if (error) return error;

  const url = new URL(req.url);
  const includeCounts = url.searchParams.get("counts") === "true";
  const data = await getTaxonomies(includeCounts);
  return NextResponse.json(data);
}
