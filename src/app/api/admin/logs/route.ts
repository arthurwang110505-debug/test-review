import { NextResponse } from "next/server";
import { desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, users } from "@/db/schema";
import { requireApiAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const sp = new URL(req.url).searchParams;
  const action = sp.get("action")?.trim();
  const q = sp.get("q")?.trim();
  const limit = Math.min(200, Math.max(10, Number(sp.get("limit") || "100")));

  let whereClause = undefined;
  if (action && action !== "all") {
    whereClause = eq(activityLogs.action, action);
  } else if (q) {
    whereClause = or(
      ilike(users.name, `%${q}%`),
      ilike(users.email, `%${q}%`),
      ilike(activityLogs.action, `%${q}%`)
    );
  }

  const rows = await db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      targetType: activityLogs.targetType,
      targetId: activityLogs.targetId,
      metadata: activityLogs.metadata,
      ipAddress: activityLogs.ipAddress,
      createdAt: activityLogs.createdAt,
      userName: users.name,
      userEmail: users.email,
    })
    .from(activityLogs)
    .leftJoin(users, eq(activityLogs.userId, users.id))
    .where(whereClause)
    .orderBy(desc(activityLogs.createdAt))
    .limit(limit);

  return NextResponse.json({
    items: rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}
