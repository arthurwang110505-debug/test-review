import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { exams } from "@/db/schema";
import { logActivity, requireApiAdmin } from "@/lib/auth";
import { config } from "@/lib/config";
import { UUID_REGEX } from "@/lib/format";
import { getPdfPageCount } from "@/lib/pdf-utils";
import {
  generatePdfStorageKey,
  getStorage,
  isValidPdfBuffer,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

const jsonPatchSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  gradeId: z.coerce.number().int().positive().optional(),
  classId: z.coerce.number().int().positive().nullable().optional(),
  subjectId: z.coerce.number().int().positive().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  academicYear: z.coerce.number().int().min(80).max(250).optional(),
  semester: z.string().trim().min(1).max(40).optional(),
  isVisible: z.boolean().optional(),
  removeAnswer: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "無效的考卷編號。" }, { status: 400 });
  }

  const existingRows = await db
    .select()
    .from(exams)
    .where(eq(exams.id, id))
    .limit(1);
  const existing = existingRows[0];
  if (!existing) {
    return NextResponse.json({ error: "找不到該份考古題。" }, { status: 404 });
  }

  const contentType = req.headers.get("content-type") || "";
  const updates: Partial<typeof exams.$inferInsert> = {
    updatedAt: new Date(),
  };
  const keysToDeleteAfter: string[] = [];
  const storage = getStorage();

  if (contentType.includes("multipart/form-data")) {
    const fd = await req.formData();
    const title = fd.get("title");
    if (typeof title === "string" && title.trim()) updates.title = title.trim();
    if (fd.has("description")) {
      const desc = String(fd.get("description") || "").trim();
      updates.description = desc || null;
    }
    if (fd.has("gradeId") && fd.get("gradeId")) {
      updates.gradeId = Number(fd.get("gradeId"));
    }
    if (fd.has("classId")) {
      const cid = String(fd.get("classId") || "");
      updates.classId = cid ? Number(cid) : null;
    }
    if (fd.has("subjectId") && fd.get("subjectId")) {
      updates.subjectId = Number(fd.get("subjectId"));
    }
    if (fd.has("categoryId") && fd.get("categoryId")) {
      updates.categoryId = Number(fd.get("categoryId"));
    }
    if (fd.has("academicYear") && fd.get("academicYear")) {
      updates.academicYear = Number(fd.get("academicYear"));
    }
    if (fd.has("semester") && fd.get("semester")) {
      updates.semester = String(fd.get("semester")).trim();
    }
    if (fd.has("isVisible")) {
      updates.isVisible = String(fd.get("isVisible")) === "true";
    }

    const targetYear = updates.academicYear ?? existing.academicYear;

    const qFile = fd.get("questionFile");
    if (qFile instanceof File && qFile.size > 0) {
      if (qFile.size > config.maxPdfSizeBytes) {
        return NextResponse.json({ error: "題目卷超過大小上限。" }, { status: 400 });
      }
      const qBuf = Buffer.from(await qFile.arrayBuffer());
      if (!isValidPdfBuffer(qBuf)) {
        return NextResponse.json({ error: "題目卷非有效 PDF 格式。" }, { status: 400 });
      }
      const newKey = generatePdfStorageKey("question", targetYear);
      await storage.putObject(newKey, qBuf);
      keysToDeleteAfter.push(existing.questionFileKey);
      updates.questionFileKey = newKey;
      updates.questionFileName = qFile.name || existing.questionFileName;
      updates.questionFileSize = qBuf.byteLength;
      updates.pageCount = await getPdfPageCount(qBuf);
    }

    const removeAnswer = String(fd.get("removeAnswer") || "") === "true";
    const aFile = fd.get("answerFile");

    if (removeAnswer && existing.answerFileKey) {
      keysToDeleteAfter.push(existing.answerFileKey);
      updates.answerFileKey = null;
      updates.answerFileName = null;
      updates.answerFileSize = null;
      updates.answerPageCount = 0;
      updates.hasAnswer = false;
    } else if (aFile instanceof File && aFile.size > 0) {
      if (aFile.size > config.maxPdfSizeBytes) {
        return NextResponse.json({ error: "答案卷超過大小上限。" }, { status: 400 });
      }
      const aBuf = Buffer.from(await aFile.arrayBuffer());
      if (!isValidPdfBuffer(aBuf)) {
        return NextResponse.json({ error: "答案卷非有效 PDF 格式。" }, { status: 400 });
      }
      const newKey = generatePdfStorageKey("answer", targetYear);
      await storage.putObject(newKey, aBuf);
      if (existing.answerFileKey) keysToDeleteAfter.push(existing.answerFileKey);
      updates.answerFileKey = newKey;
      updates.answerFileName = aFile.name || `${existing.title}_答案卷.pdf`;
      updates.answerFileSize = aBuf.byteLength;
      updates.answerPageCount = await getPdfPageCount(aBuf);
      updates.hasAnswer = true;
    }
  } else {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "無效的 JSON 請求。" }, { status: 400 });
    }
    const parsed = jsonPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "欄位資料有誤。" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    if (d.title !== undefined) updates.title = d.title;
    if (d.description !== undefined) updates.description = d.description;
    if (d.gradeId !== undefined) updates.gradeId = d.gradeId;
    if (d.classId !== undefined) updates.classId = d.classId;
    if (d.subjectId !== undefined) updates.subjectId = d.subjectId;
    if (d.categoryId !== undefined) updates.categoryId = d.categoryId;
    if (d.academicYear !== undefined) updates.academicYear = d.academicYear;
    if (d.semester !== undefined) updates.semester = d.semester;
    if (d.isVisible !== undefined) updates.isVisible = d.isVisible;
    if (d.removeAnswer && existing.answerFileKey) {
      keysToDeleteAfter.push(existing.answerFileKey);
      updates.answerFileKey = null;
      updates.answerFileName = null;
      updates.answerFileSize = null;
      updates.answerPageCount = 0;
      updates.hasAnswer = false;
    }
  }

  const [updated] = await db
    .update(exams)
    .set(updates)
    .where(eq(exams.id, id))
    .returning();

  for (const oldKey of keysToDeleteAfter) {
    await storage.deleteObject(oldKey).catch(() => undefined);
  }

  await logActivity({
    userId: user.id,
    action: "exam.update",
    targetType: "exam",
    targetId: id,
    metadata: { title: updated.title, isVisible: updated.isVisible },
    reqHeaders: req.headers,
  });

  return NextResponse.json({ exam: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "無效的考卷編號。" }, { status: 400 });
  }

  const rows = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
  const existing = rows[0];
  if (!existing) {
    return NextResponse.json({ error: "找不到該份考古題。" }, { status: 404 });
  }

  await db.delete(exams).where(eq(exams.id, id));

  const storage = getStorage();
  await storage.deleteObject(existing.questionFileKey).catch(() => undefined);
  if (existing.answerFileKey) {
    await storage.deleteObject(existing.answerFileKey).catch(() => undefined);
  }

  await logActivity({
    userId: user.id,
    action: "exam.delete",
    targetType: "exam",
    targetId: id,
    metadata: { title: existing.title },
    reqHeaders: req.headers,
  });

  return NextResponse.json({ ok: true });
}
