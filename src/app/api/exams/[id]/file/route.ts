import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { downloads, exams } from "@/db/schema";
import { logActivity, requireApiUser, verifyFileToken } from "@/lib/auth";
import { UUID_REGEX } from "@/lib/format";
import { getStorage, sanitizeDownloadFilename } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  // 1. Must hold an active authenticated school session cookie
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "無效的考卷編號。" }, { status: 400 });
  }

  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") === "answer" ? "answer" : "question";
  const token = url.searchParams.get("token") || "";
  const isDownload = url.searchParams.get("download") === "1";

  // 2. Must also hold a valid, non-expired HMAC-signed token bound to THIS user, exam, and file kind
  const payload = verifyFileToken(token);
  if (
    !payload ||
    payload.uid !== user.id ||
    payload.eid !== id ||
    payload.kind !== kind
  ) {
    return NextResponse.json(
      { error: "檔案存取憑證無效或已過期，請重新整理頁面。" },
      { status: 403 }
    );
  }

  // 3. Verify exam exists & user has visibility permission
  const rows = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
  const exam = rows[0];
  if (!exam || (!exam.isVisible && user.role !== "admin")) {
    return NextResponse.json({ error: "找不到該份考古題。" }, { status: 404 });
  }

  const fileKey = kind === "answer" ? exam.answerFileKey : exam.questionFileKey;
  const rawName =
    kind === "answer"
      ? exam.answerFileName || `${exam.title}_答案卷.pdf`
      : exam.questionFileName || `${exam.title}.pdf`;

  if (!fileKey) {
    return NextResponse.json({ error: "找不到對應的 PDF 檔案。" }, { status: 404 });
  }

  let fileBuffer: Buffer;
  try {
    fileBuffer = await getStorage().getObject(fileKey);
  } catch {
    return NextResponse.json(
      { error: "儲存空間中找不到此 PDF 檔案，請聯繫管理員。" },
      { status: 404 }
    );
  }

  // 4. Record download + atomically increment download count when downloading
  if (isDownload) {
    await Promise.all([
      db.insert(downloads).values({
        userId: user.id,
        examId: exam.id,
        fileType: kind,
      }),
      db
        .update(exams)
        .set({
          downloadCount: sql`${exams.downloadCount} + 1`,
        })
        .where(eq(exams.id, exam.id)),
      logActivity({
        userId: user.id,
        action: "exam.download",
        targetType: "exam",
        targetId: exam.id,
        metadata: { title: exam.title, fileType: kind },
        reqHeaders: req.headers,
      }),
    ]);
  }

  const safeName = sanitizeDownloadFilename(rawName, `exam-${exam.id}.pdf`);
  const encodedName = encodeURIComponent(safeName);
  const disposition = isDownload ? "attachment" : "inline";

  return new NextResponse(new Uint8Array(fileBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(fileBuffer.byteLength),
      "Content-Disposition": `${disposition}; filename="exam.pdf"; filename*=UTF-8''${encodedName}`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Referrer-Policy": "no-referrer",
    },
  });
}
