import { NextResponse } from "next/server";
import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { downloads, users } from "@/db/schema";
import {
  hashPassword,
  isAllowedSchoolEmail,
  logActivity,
  requireApiAdmin,
  toSafeUser,
} from "@/lib/auth";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const q = new URL(req.url).searchParams.get("q")?.trim();
  const whereClause = q
    ? or(
        ilike(users.name, `%${q}%`),
        ilike(users.email, `%${q}%`),
        ilike(users.department, `%${q}%`)
      )
    : undefined;

  const rows = await db
    .select({
      user: users,
      downloadCount: sql<number>`count(${downloads.id})::int`,
    })
    .from(users)
    .leftJoin(downloads, eq(downloads.userId, users.id))
    .where(whereClause)
    .groupBy(users.id)
    .orderBy(desc(users.createdAt));

  return NextResponse.json({
    items: rows.map((r) => ({
      ...toSafeUser(r.user),
      downloadCount: r.downloadCount,
    })),
  });
}

const createUserSchema = z.object({
  email: z.string().trim().email("請輸入有效的 Email"),
  name: z.string().trim().min(1, "請輸入姓名").max(60),
  password: z.string().min(8, "密碼長度至少需 8 個字元").max(128),
  role: z.enum(["student", "admin"]).default("student"),
  department: z.string().trim().max(60).optional(),
});

export async function POST(req: Request) {
  const { user: admin, error } = await requireApiAdmin();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式。" }, { status: 400 });
  }

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "欄位資料有誤。" },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  if (!isAllowedSchoolEmail(email)) {
    return NextResponse.json(
      { error: `帳號 Email 必須屬於本校網域（@${config.allowedDomains.join("、@")}）。` },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  try {
    const [created] = await db
      .insert(users)
      .values({
        email,
        name: parsed.data.name,
        role: parsed.data.role,
        authProvider: "local",
        passwordHash,
        emailVerified: true,
        isActive: true,
        department: parsed.data.department || null,
      })
      .returning();

    await logActivity({
      userId: admin.id,
      action: "user.create",
      targetType: "user",
      targetId: created.id,
      metadata: { email: created.email, role: created.role },
      reqHeaders: req.headers,
    });

    return NextResponse.json({ user: toSafeUser(created) }, { status: 201 });
  } catch (err: unknown) {
    const pgCode = (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === "23505") {
      return NextResponse.json({ error: "此 Email 帳號已存在。" }, { status: 409 });
    }
    return NextResponse.json({ error: "建立帳號失敗。" }, { status: 400 });
  }
}
