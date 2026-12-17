import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  hashPassword,
  logActivity,
  requireApiAdmin,
  revokeAllUserSessions,
  toSafeUser,
} from "@/lib/auth";
import { UUID_REGEX } from "@/lib/format";

export const dynamic = "force-dynamic";

const patchUserSchema = z.object({
  role: z.enum(["student", "admin"]).optional(),
  isActive: z.boolean().optional(),
  name: z.string().trim().min(1).max(60).optional(),
  department: z.string().trim().max(60).nullable().optional(),
  password: z.string().min(8).max(128).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, error } = await requireApiAdmin();
  if (error) return error;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "無效的使用者編號。" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式。" }, { status: 400 });
  }

  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "欄位資料有誤。" },
      { status: 400 }
    );
  }

  // Guard against admin accidentally locking themselves out
  if (id === admin.id) {
    if (parsed.data.role === "student") {
      return NextResponse.json(
        { error: "無法取消自己的管理員權限。" },
        { status: 400 }
      );
    }
    if (parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "無法停用目前登入中的自己的帳號。" },
        { status: 400 }
      );
    }
  }

  const updates: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (parsed.data.role !== undefined) updates.role = parsed.data.role;
  if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive;
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.department !== undefined)
    updates.department = parsed.data.department;
  if (parsed.data.password) {
    updates.passwordHash = await hashPassword(parsed.data.password);
  }

  const [updated] = await db
    .update(users)
    .set(updates)
    .where(eq(users.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "找不到該使用者。" }, { status: 404 });
  }

  // Immediately terminate active sessions if user was disabled
  if (parsed.data.isActive === false) {
    await revokeAllUserSessions(id);
  }

  await logActivity({
    userId: admin.id,
    action: "user.update",
    targetType: "user",
    targetId: id,
    metadata: {
      email: updated.email,
      role: parsed.data.role,
      isActive: parsed.data.isActive,
    },
    reqHeaders: req.headers,
  });

  return NextResponse.json({ user: toSafeUser(updated) });
}
