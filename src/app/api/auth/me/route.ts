import { NextResponse } from "next/server";
import { requireApiEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const { email, error } = await requireApiEmail();
  if (error) return error;
  return NextResponse.json({ email });
}
