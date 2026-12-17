import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  academicYears,
  classes,
  examCategories,
  grades,
  subjects,
} from "@/db/schema";
import { logActivity, requireApiAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ type: string; id: string }> }
) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  const { type, id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "無效的項目編號。" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "無效的請求格式。" }, { status: 400 });
  }

  try {
    if (type === "grades") {
      const parsed = z
        .object({
          name: z.string().trim().min(1).max(30).optional(),
          level: z.string().trim().min(1).max(20).optional(),
          sortOrder: z.coerce.number().int().optional(),
        })
        .safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "欄位錯誤" }, { status: 400 });
      const [item] = await db.update(grades).set(parsed.data).where(eq(grades.id, id)).returning();
      if (!item) return NextResponse.json({ error: "找不到項目" }, { status: 404 });
      await logActivity({ userId: user.id, action: "taxonomy.update", targetType: "grade", targetId: String(id), reqHeaders: req.headers });
      return NextResponse.json({ item });
    }

    if (type === "classes") {
      const parsed = z
        .object({
          name: z.string().trim().min(1).max(30).optional(),
          gradeId: z.coerce.number().int().positive().optional(),
          sortOrder: z.coerce.number().int().optional(),
        })
        .safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "欄位錯誤" }, { status: 400 });
      const [item] = await db.update(classes).set(parsed.data).where(eq(classes.id, id)).returning();
      if (!item) return NextResponse.json({ error: "找不到項目" }, { status: 404 });
      await logActivity({ userId: user.id, action: "taxonomy.update", targetType: "class", targetId: String(id), reqHeaders: req.headers });
      return NextResponse.json({ item });
    }

    if (type === "subjects") {
      const parsed = z
        .object({
          name: z.string().trim().min(1).max(30).optional(),
          code: z.string().trim().max(16).nullable().optional(),
          color: z.string().trim().max(20).optional(),
          sortOrder: z.coerce.number().int().optional(),
        })
        .safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "欄位錯誤" }, { status: 400 });
      const [item] = await db.update(subjects).set(parsed.data).where(eq(subjects.id, id)).returning();
      if (!item) return NextResponse.json({ error: "找不到項目" }, { status: 404 });
      await logActivity({ userId: user.id, action: "taxonomy.update", targetType: "subject", targetId: String(id), reqHeaders: req.headers });
      return NextResponse.json({ item });
    }

    if (type === "categories") {
      const parsed = z
        .object({
          name: z.string().trim().min(1).max(40).optional(),
          sortOrder: z.coerce.number().int().optional(),
        })
        .safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "欄位錯誤" }, { status: 400 });
      const [item] = await db.update(examCategories).set(parsed.data).where(eq(examCategories.id, id)).returning();
      if (!item) return NextResponse.json({ error: "找不到項目" }, { status: 404 });
      await logActivity({ userId: user.id, action: "taxonomy.update", targetType: "category", targetId: String(id), reqHeaders: req.headers });
      return NextResponse.json({ item });
    }

    if (type === "academic-years") {
      const parsed = z
        .object({
          year: z.coerce.number().int().min(80).max(250).optional(),
          semester: z.string().trim().min(1).max(20).optional(),
          isCurrent: z.boolean().optional(),
          sortOrder: z.coerce.number().int().optional(),
        })
        .safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "欄位錯誤" }, { status: 400 });
      const updates: Partial<typeof academicYears.$inferInsert> = { ...parsed.data };
      if (parsed.data.year && parsed.data.semester) {
        updates.label = `${parsed.data.year}學年度 ${parsed.data.semester}`;
      }
      const [item] = await db.update(academicYears).set(updates).where(eq(academicYears.id, id)).returning();
      if (!item) return NextResponse.json({ error: "找不到項目" }, { status: 404 });
      await logActivity({ userId: user.id, action: "taxonomy.update", targetType: "academic_year", targetId: String(id), reqHeaders: req.headers });
      return NextResponse.json({ item });
    }

    return NextResponse.json({ error: "不支援的分類類型。" }, { status: 400 });
  } catch (err: unknown) {
    const pgCode = (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === "23505") {
      return NextResponse.json({ error: "名稱與現有項目重複。" }, { status: 409 });
    }
    return NextResponse.json({ error: "更新項目失敗。" }, { status: 400 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ type: string; id: string }> }
) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  const { type, id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "無效的項目編號。" }, { status: 400 });
  }

  try {
    if (type === "grades") {
      await db.delete(grades).where(eq(grades.id, id));
    } else if (type === "classes") {
      await db.delete(classes).where(eq(classes.id, id));
    } else if (type === "subjects") {
      await db.delete(subjects).where(eq(subjects.id, id));
    } else if (type === "categories") {
      await db.delete(examCategories).where(eq(examCategories.id, id));
    } else if (type === "academic-years") {
      await db.delete(academicYears).where(eq(academicYears.id, id));
    } else {
      return NextResponse.json({ error: "不支援的分類類型。" }, { status: 400 });
    }

    await logActivity({
      userId: user.id,
      action: "taxonomy.delete",
      targetType: type,
      targetId: String(id),
      reqHeaders: req.headers,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const pgCode = (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === "23503") {
      return NextResponse.json(
        { error: "此分類目前仍有考古題使用中，無法刪除。請先修改或移除相關考卷。" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "刪除項目失敗。" }, { status: 400 });
  }
}
