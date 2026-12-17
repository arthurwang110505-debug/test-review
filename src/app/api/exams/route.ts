import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { queryExams } from "@/lib/queries";

export const dynamic = "force-dynamic";

function parsePositiveInt(val: string | null): number | undefined {
  if (!val) return undefined;
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export async function GET(req: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const url = new URL(req.url);
  const sp = url.searchParams;

  const includeHidden =
    user.role === "admin" && sp.get("includeHidden") === "true";
  const visibilityParam = sp.get("visibility");
  const visibility =
    visibilityParam === "visible" || visibilityParam === "hidden"
      ? visibilityParam
      : "all";

  const sortParam = sp.get("sort");
  const sort =
    sortParam === "updated" ||
    sortParam === "popular" ||
    sortParam === "year_desc" ||
    sortParam === "year_asc" ||
    sortParam === "newest"
      ? sortParam
      : "newest";

  const result = await queryExams({
    q: sp.get("q") || undefined,
    gradeId: parsePositiveInt(sp.get("gradeId")),
    classId: parsePositiveInt(sp.get("classId")),
    subjectId: parsePositiveInt(sp.get("subjectId")),
    categoryId: parsePositiveInt(sp.get("categoryId")),
    academicYear: parsePositiveInt(sp.get("academicYear")),
    semester: sp.get("semester") || undefined,
    hasAnswer: sp.get("hasAnswer") === "true",
    includeHidden,
    visibility,
    sort,
    page: parsePositiveInt(sp.get("page")) ?? 1,
    pageSize: parsePositiveInt(sp.get("pageSize")) ?? 12,
    userId: user.id,
  });

  return NextResponse.json(result);
}
