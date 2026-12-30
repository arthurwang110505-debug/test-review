import { NextResponse } from "next/server";
import { requireApiEmail } from "@/lib/auth";
import { listDownloadRows } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const { email, error } = await requireApiEmail();
  if (error) return error;

  return NextResponse.json({ items: listDownloadRows(email) });
}
