import { loadStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    loadStore();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
