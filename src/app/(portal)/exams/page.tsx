import React from "react";
import { requirePageUser } from "@/lib/auth";
import { getTaxonomies, queryExams } from "@/lib/queries";
import { ExamBrowser } from "@/components/ExamBrowser";

export const dynamic = "force-dynamic";

function parseIntOpt(v?: string): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export default async function ExamsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await requirePageUser();
  const sp = await searchParams;

  const sortParam = sp.sort || "newest";
  const sort =
    sortParam === "updated" ||
    sortParam === "popular" ||
    sortParam === "year_desc" ||
    sortParam === "year_asc"
      ? sortParam
      : "newest";

  const page = parseIntOpt(sp.page) ?? 1;

  const [taxonomies, result] = await Promise.all([
    getTaxonomies(false),
    queryExams({
      q: sp.q || undefined,
      gradeId: parseIntOpt(sp.gradeId),
      classId: parseIntOpt(sp.classId),
      subjectId: parseIntOpt(sp.subjectId),
      categoryId: parseIntOpt(sp.categoryId),
      academicYear: parseIntOpt(sp.academicYear),
      semester: sp.semester || undefined,
      hasAnswer: sp.hasAnswer === "true",
      sort,
      page,
      pageSize: 12,
      userId: user.id,
    }),
  ]);

  return (
    <ExamBrowser
      taxonomies={{
        grades: taxonomies.grades,
        classes: taxonomies.classes,
        subjects: taxonomies.subjects,
        categories: taxonomies.categories,
        academicYears: taxonomies.academicYears,
      }}
      filters={{
        q: sp.q || "",
        gradeId: sp.gradeId || "",
        classId: sp.classId || "",
        subjectId: sp.subjectId || "",
        categoryId: sp.categoryId || "",
        academicYear: sp.academicYear || "",
        semester: sp.semester || "",
        hasAnswer: sp.hasAnswer === "true",
        sort,
        page: result.page,
      }}
      items={result.items}
      total={result.total}
      totalPages={result.totalPages}
    />
  );
}
