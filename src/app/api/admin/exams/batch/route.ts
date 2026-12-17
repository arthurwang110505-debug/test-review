import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { exams } from "@/db/schema";
import { logActivity, requireApiAdmin } from "@/lib/auth";
import { config } from "@/lib/config";
import { getPdfPageCount } from "@/lib/pdf-utils";
import {
  generatePdfStorageKey,
  getStorage,
  isValidPdfBuffer,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

const batchItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  gradeId: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive().nullable().optional(),
  subjectId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
  academicYear: z.coerce.number().int().min(80).max(250),
  semester: z.string().trim().min(1).max(40),
  isVisible: z.boolean().optional().default(true),
  description: z.string().trim().max(2000).optional(),
});

export async function POST(req: Request) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "無法解析批次上傳表單。" }, { status: 400 });
  }

  const rawManifest = String(formData.get("manifest") || "");
  let manifestList: unknown;
  try {
    manifestList = JSON.parse(rawManifest);
  } catch {
    return NextResponse.json({ error: "批次清單格式錯誤。" }, { status: 400 });
  }

  const parsedManifest = z.array(batchItemSchema).min(1).max(30).safeParse(manifestList);
  if (!parsedManifest.success) {
    return NextResponse.json(
      { error: "批次清單包含無效欄位（單次最多 30 份）。" },
      { status: 400 }
    );
  }

  const storage = getStorage();
  const results: {
    index: number;
    title: string;
    ok: boolean;
    id?: string;
    error?: string;
  }[] = [];

  for (let i = 0; i < parsedManifest.data.length; i++) {
    const meta = parsedManifest.data[i];
    const qFile = formData.get(`file_${i}`);
    const aFile = formData.get(`answer_${i}`);

    if (!(qFile instanceof File) || qFile.size === 0) {
      results.push({ index: i, title: meta.title, ok: false, error: "缺少題目卷檔案" });
      continue;
    }
    if (qFile.size > config.maxPdfSizeBytes) {
      results.push({ index: i, title: meta.title, ok: false, error: "題目卷超過大小上限" });
      continue;
    }

    const qBuf = Buffer.from(await qFile.arrayBuffer());
    if (!isValidPdfBuffer(qBuf)) {
      results.push({ index: i, title: meta.title, ok: false, error: "非有效 PDF 格式" });
      continue;
    }

    const qKey = generatePdfStorageKey("question", meta.academicYear);
    let aKey: string | null = null;
    let aName: string | null = null;
    let aSize: number | null = null;
    let aPages = 0;

    try {
      const qPages = await getPdfPageCount(qBuf);
      await storage.putObject(qKey, qBuf);

      if (aFile instanceof File && aFile.size > 0) {
        const aBuf = Buffer.from(await aFile.arrayBuffer());
        if (aBuf.byteLength <= config.maxPdfSizeBytes && isValidPdfBuffer(aBuf)) {
          aKey = generatePdfStorageKey("answer", meta.academicYear);
          aName = aFile.name || `${meta.title}_答案卷.pdf`;
          aSize = aBuf.byteLength;
          aPages = await getPdfPageCount(aBuf);
          await storage.putObject(aKey, aBuf);
        }
      }

      const [created] = await db
        .insert(exams)
        .values({
          title: meta.title,
          description: meta.description || null,
          gradeId: meta.gradeId,
          classId: meta.classId ?? null,
          subjectId: meta.subjectId,
          categoryId: meta.categoryId,
          academicYear: meta.academicYear,
          semester: meta.semester,
          questionFileKey: qKey,
          questionFileName: qFile.name || `${meta.title}.pdf`,
          questionFileSize: qBuf.byteLength,
          answerFileKey: aKey,
          answerFileName: aName,
          answerFileSize: aSize,
          hasAnswer: Boolean(aKey),
          pageCount: qPages,
          answerPageCount: aPages,
          uploaderId: user.id,
          isVisible: meta.isVisible,
        })
        .returning({ id: exams.id });

      results.push({ index: i, title: meta.title, ok: true, id: created.id });
    } catch {
      await storage.deleteObject(qKey);
      if (aKey) await storage.deleteObject(aKey);
      results.push({ index: i, title: meta.title, ok: false, error: "資料庫寫入失敗" });
    }
  }

  const succeeded = results.filter((r) => r.ok).length;
  if (succeeded > 0) {
    await logActivity({
      userId: user.id,
      action: "exam.batch_create",
      targetType: "exam",
      metadata: { total: results.length, succeeded },
      reqHeaders: req.headers,
    });
  }

  return NextResponse.json({
    ok: succeeded > 0,
    succeeded,
    failed: results.length - succeeded,
    results,
  });
}
