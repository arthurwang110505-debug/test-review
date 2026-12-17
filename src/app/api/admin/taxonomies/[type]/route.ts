import { NextResponse } from "next/server";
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

export async function POST(
  req: Request,
  context: { params: Promise<{ type: string }> }
) {
  const { user, error } = await requireApiAdmin();
  if (error) return error;

  const { type } = await context.params;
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
          name: z.string().trim().min(1, "請輸入年級名稱").max(30),
          level: z.string().trim().min(1).max(20).default("高中"),
          sortOrder: z.coerce.number().int().default(0),
        })
        .safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "欄位錯誤" },
          { status: 400 }
        );
      }
      const [item] = await db.insert(grades).values(parsed.data).returning();
      await logActivity({
        userId: user.id,
        action: "taxonomy.create",
        targetType: "grade",
        targetId: String(item.id),
        metadata: { name: item.name },
        reqHeaders: req.headers,
      });
      return NextResponse.json({ item }, { status: 201 });
    }

    if (type === "classes") {
      const parsed = z
        .object({
          gradeId: z.coerce.number().int().positive("請選擇所屬年級"),
          name: z.string().trim().min(1, "請輸入班級名稱").max(30),
          sortOrder: z.coerce.number().int().default(0),
        })
        .safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "欄位錯誤" },
          { status: 400 }
        );
      }
      const [item] = await db.insert(classes).values(parsed.data).returning();
      await logActivity({
        userId: user.id,
        action: "taxonomy.create",
        targetType: "class",
        targetId: String(item.id),
        metadata: { name: item.name, gradeId: item.gradeId },
        reqHeaders: req.headers,
      });
      return NextResponse.json({ item }, { status: 201 });
    }

    if (type === "subjects") {
      const parsed = z
        .object({
          name: z.string().trim().min(1, "請輸入科目名稱").max(30),
          code: z.string().trim().max(16).optional(),
          color: z.string().trim().max(20).default("indigo"),
          sortOrder: z.coerce.number().int().default(0),
        })
        .safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "欄位錯誤" },
          { status: 400 }
        );
      }
      const [item] = await db
        .insert(subjects)
        .values({ ...parsed.data, code: parsed.data.code || null })
        .returning();
      await logActivity({
        userId: user.id,
        action: "taxonomy.create",
        targetType: "subject",
        targetId: String(item.id),
        metadata: { name: item.name },
        reqHeaders: req.headers,
      });
      return NextResponse.json({ item }, { status: 201 });
    }

    if (type === "categories") {
      const parsed = z
        .object({
          name: z.string().trim().min(1, "請輸入考試類型名稱").max(40),
          sortOrder: z.coerce.number().int().default(0),
        })
        .safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "欄位錯誤" },
          { status: 400 }
        );
      }
      const [item] = await db
        .insert(examCategories)
        .values(parsed.data)
        .returning();
      await logActivity({
        userId: user.id,
        action: "taxonomy.create",
        targetType: "category",
        targetId: String(item.id),
        metadata: { name: item.name },
        reqHeaders: req.headers,
      });
      return NextResponse.json({ item }, { status: 201 });
    }

    if (type === "academic-years") {
      const parsed = z
        .object({
          year: z.coerce.number().int().min(80, "學年度格式錯誤").max(250),
          semester: z.string().trim().min(1, "請輸入學期").max(20),
          isCurrent: z.boolean().optional().default(false),
          sortOrder: z.coerce.number().int().default(0),
        })
        .safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "欄位錯誤" },
          { status: 400 }
        );
      }
      const label = `${parsed.data.year}學年度 ${parsed.data.semester}`;
      const [item] = await db
        .insert(academicYears)
        .values({ ...parsed.data, label })
        .returning();
      await logActivity({
        userId: user.id,
        action: "taxonomy.create",
        targetType: "academic_year",
        targetId: String(item.id),
        metadata: { label },
        reqHeaders: req.headers,
      });
      return NextResponse.json({ item }, { status: 201 });
    }

    return NextResponse.json({ error: "不支援的分類類型。" }, { status: 400 });
  } catch (err: unknown) {
    const pgCode = (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === "23505") {
      return NextResponse.json({ error: "此項目名稱已存在，請勿重複新增。" }, { status: 409 });
    }
    return NextResponse.json({ error: "新增分類項目失敗。" }, { status: 400 });
  }
}
