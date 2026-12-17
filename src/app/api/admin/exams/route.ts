import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { exams } from "@/db/schema";
import { logActivity, requireApiAdmin } from "@/lib/auth";
import { config } from "@/lib/config";
import { getPdfPageCount } from "@/lib/pdf-utils";
import { queryExams } from "@/lib/queries";
import {
  generatePdfStorageKey,
  getStorage,
  isValidPdfBuffer,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

function parsePositiveInt(val: string | null): number | undefined {
  if (!val) return undefined;
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export async function GET(req: Request) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  const sp = new URL(req.url).searchParams;
  const vis = sp.get("visibility");
  const result = await queryExams({
    q: sp.get("q") || undefined,
    gradeId: parsePositiveInt(sp.get("gradeId")),
    subjectId: parsePositiveInt(sp.get("subjectId")),
    categoryId: parsePositiveInt(sp.get("categoryId")),
    academicYear: parsePositiveInt(sp.get("academicYear")),
    includeHidden: true,
    visibility: vis === "visible" || vis === "hidden" ? vis : "all",
    sort: (sp.get("sort") as "newest" | "updated" | "popular") || "newest",
    page: parsePositiveInt(sp.get("page")) ?? 1,
    pageSize: parsePositiveInt(sp.get("pageSize")) ?? 15,
    userId: user.id,
  });

  return NextResponse.json(result);
}

const createMetaSchema = z.object({
  title: z.string().trim().min(2, "請輸入至少 2 字的考卷名稱").max(200),
  description: z.string().trim().max(2000).optional(),
  gradeId: z.coerce.number().int().positive("請選擇年級"),
  classId: z
    .string()
    .optional()
    .transform((v) => (v && v !== "" ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v > 0), "無效的班級"),
  subjectId: z.coerce.number().int().positive("請選擇科目"),
  categoryId: z.coerce.number().int().positive("請選擇考試類型"),
  academicYear: z.coerce.number().int().min(80, "學年度格式錯誤").max(250),
  semester: z.string().trim().min(1, "請選擇學期").max(40),
  isVisible: z
    .string()
    .optional()
    .transform((v) => v !== "false"),
});

export async function POST(req: Request) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "無法解析上傳表單資料。" }, { status: 400 });
  }

  const parsed = createMetaSchema.safeParse({
    title: String(formData.get("title") || ""),
    description: String(formData.get("description") || "") || undefined,
    gradeId: formData.get("gradeId"),
    classId: String(formData.get("classId") || ""),
    subjectId: formData.get("subjectId"),
    categoryId: formData.get("categoryId"),
    academicYear: formData.get("academicYear"),
    semester: String(formData.get("semester") || ""),
    isVisible: String(formData.get("isVisible") ?? "true"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "欄位資料有誤。" },
      { status: 400 }
    );
  }

  const questionFile = formData.get("questionFile");
  if (!(questionFile instanceof File) || questionFile.size === 0) {
    return NextResponse.json({ error: "請上傳題目卷 PDF 檔案。" }, { status: 400 });
  }
  if (questionFile.size > config.maxPdfSizeBytes) {
    return NextResponse.json(
      { error: `題目卷檔案超過上限（${Math.round(config.maxPdfSizeBytes / 1024 / 1024)} MB）。` },
      { status: 400 }
    );
  }

  const qBuffer = Buffer.from(await questionFile.arrayBuffer());
  if (!isValidPdfBuffer(qBuffer)) {
    return NextResponse.json(
      { error: "題目卷必須為有效的 PDF 檔案格式（檔頭驗證失敗）。" },
      { status: 400 }
    );
  }

  const storage = getStorage();
  const qKey = generatePdfStorageKey("question", parsed.data.academicYear);
  const qPages = await getPdfPageCount(qBuffer);
  await storage.putObject(qKey, qBuffer);

  let aKey: string | null = null;
  let aName: string | null = null;
  let aSize: number | null = null;
  let aPages = 0;

  const answerFile = formData.get("answerFile");
  if (answerFile instanceof File && answerFile.size > 0) {
    if (answerFile.size > config.maxPdfSizeBytes) {
      await storage.deleteObject(qKey);
      return NextResponse.json(
        { error: `答案卷檔案超過上限（${Math.round(config.maxPdfSizeBytes / 1024 / 1024)} MB）。` },
        { status: 400 }
      );
    }
    const aBuffer = Buffer.from(await answerFile.arrayBuffer());
    if (!isValidPdfBuffer(aBuffer)) {
      await storage.deleteObject(qKey);
      return NextResponse.json(
        { error: "答案卷必須為有效的 PDF 檔案格式（檔頭驗證失敗）。" },
        { status: 400 }
      );
    }
    aKey = generatePdfStorageKey("answer", parsed.data.academicYear);
    aName = answerFile.name || `${parsed.data.title}_答案卷.pdf`;
    aSize = aBuffer.byteLength;
    aPages = await getPdfPageCount(aBuffer);
    await storage.putObject(aKey, aBuffer);
  }

  try {
    const inserted = await db
      .insert(exams)
      .values({
        title: parsed.data.title,
        description: parsed.data.description || null,
        gradeId: parsed.data.gradeId,
        classId: parsed.data.classId,
        subjectId: parsed.data.subjectId,
        categoryId: parsed.data.categoryId,
        academicYear: parsed.data.academicYear,
        semester: parsed.data.semester,
        questionFileKey: qKey,
        questionFileName: questionFile.name || `${parsed.data.title}.pdf`,
        questionFileSize: qBuffer.byteLength,
        answerFileKey: aKey,
        answerFileName: aName,
        answerFileSize: aSize,
        hasAnswer: Boolean(aKey),
        pageCount: qPages,
        answerPageCount: aPages,
        uploaderId: user.id,
        isVisible: parsed.data.isVisible,
      })
      .returning();

    const created = inserted[0];
    await logActivity({
      userId: user.id,
      action: "exam.create",
      targetType: "exam",
      targetId: created.id,
      metadata: { title: created.title, hasAnswer: created.hasAnswer },
      reqHeaders: req.headers,
    });

    return NextResponse.json({ exam: created }, { status: 201 });
  } catch (err) {
    await storage.deleteObject(qKey);
    if (aKey) await storage.deleteObject(aKey);
    console.error("[admin/exams POST]", err);
    return NextResponse.json(
      { error: "儲存考古題資料失敗，請確認所選分類有效。" },
      { status: 400 }
    );
  }
}
