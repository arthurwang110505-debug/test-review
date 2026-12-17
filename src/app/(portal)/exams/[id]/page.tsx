import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { exams } from "@/db/schema";
import { requirePageUser } from "@/lib/auth";
import { UUID_REGEX } from "@/lib/format";
import { getExamById, queryExams } from "@/lib/queries";
import { ExamDetailClient } from "@/components/ExamDetailClient";

export const dynamic = "force-dynamic";

export default async function ExamDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const exam = await getExamById(id, {
    userId: user.id,
    includeHidden: user.role === "admin",
  });

  if (!exam) {
    notFound();
  }

  // Increment view count quietly
  await db
    .update(exams)
    .set({ viewCount: sql`${exams.viewCount} + 1` })
    .where(eq(exams.id, exam.id))
    .catch(() => undefined);

  const related = await queryExams({
    subjectId: exam.subject.id,
    pageSize: 5,
    userId: user.id,
  });
  const relatedExams = related.items.filter((x) => x.id !== exam.id).slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
      {/* Breadcrumb */}
      <nav
        aria-label="麵包屑導覽"
        className="print-hide flex items-center gap-1.5 text-xs text-slate-500 mb-4 overflow-x-auto whitespace-nowrap"
      >
        <Link href="/" className="hover:text-[#1E3A5F]">
          首頁
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <Link href="/exams" className="hover:text-[#1E3A5F]">
          考古題庫
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <Link
          href={`/exams?subjectId=${exam.subject.id}`}
          className="hover:text-[#1E3A5F]"
        >
          {exam.subject.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span className="text-slate-800 font-medium truncate max-w-[320px]">
          {exam.title}
        </span>
      </nav>

      <ExamDetailClient
        exam={exam}
        isAdmin={user.role === "admin"}
        relatedExams={relatedExams}
      />
    </div>
  );
}
