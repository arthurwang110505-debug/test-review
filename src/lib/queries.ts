import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import {
  academicYears,
  classes,
  examCategories,
  exams,
  favorites,
  grades,
  subjects,
  users,
} from "@/db/schema";

export type ExamListItem = {
  id: string;
  title: string;
  description: string | null;
  academicYear: number;
  semester: string;
  hasAnswer: boolean;
  pageCount: number;
  answerPageCount: number;
  downloadCount: number;
  viewCount: number;
  isVisible: boolean;
  questionFileName: string;
  questionFileSize: number;
  answerFileName: string | null;
  answerFileSize: number | null;
  createdAt: string;
  updatedAt: string;
  grade: { id: number; name: string; level: string };
  schoolClass: { id: number; name: string } | null;
  subject: { id: number; name: string; color: string; code: string | null };
  category: { id: number; name: string };
  uploader: { id: string; name: string } | null;
  isFavorited: boolean;
};

export async function getTaxonomies(includeCounts = false) {
  const [gradeRows, classRows, subjectRows, categoryRows, yearRows] =
    await Promise.all([
      db
        .select()
        .from(grades)
        .orderBy(asc(grades.sortOrder), asc(grades.id)),
      db
        .select({
          id: classes.id,
          gradeId: classes.gradeId,
          name: classes.name,
          sortOrder: classes.sortOrder,
          gradeName: grades.name,
        })
        .from(classes)
        .innerJoin(grades, eq(classes.gradeId, grades.id))
        .orderBy(asc(grades.sortOrder), asc(classes.sortOrder), asc(classes.id)),
      db
        .select()
        .from(subjects)
        .orderBy(asc(subjects.sortOrder), asc(subjects.id)),
      db
        .select()
        .from(examCategories)
        .orderBy(asc(examCategories.sortOrder), asc(examCategories.id)),
      db
        .select()
        .from(academicYears)
        .orderBy(desc(academicYears.year), asc(academicYears.sortOrder), asc(academicYears.id)),
    ]);

  if (!includeCounts) {
    return {
      grades: gradeRows,
      classes: classRows,
      subjects: subjectRows,
      categories: categoryRows,
      academicYears: yearRows,
    };
  }

  const [gradeCounts, subjectCounts] = await Promise.all([
    db
      .select({
        gradeId: exams.gradeId,
        count: sql<number>`count(*)::int`,
      })
      .from(exams)
      .where(eq(exams.isVisible, true))
      .groupBy(exams.gradeId),
    db
      .select({
        subjectId: exams.subjectId,
        count: sql<number>`count(*)::int`,
      })
      .from(exams)
      .where(eq(exams.isVisible, true))
      .groupBy(exams.subjectId),
  ]);

  const gradeCountMap = new Map(gradeCounts.map((r) => [r.gradeId, r.count]));
  const subjectCountMap = new Map(
    subjectCounts.map((r) => [r.subjectId, r.count])
  );

  return {
    grades: gradeRows.map((g) => ({
      ...g,
      examCount: gradeCountMap.get(g.id) ?? 0,
    })),
    classes: classRows,
    subjects: subjectRows.map((s) => ({
      ...s,
      examCount: subjectCountMap.get(s.id) ?? 0,
    })),
    categories: categoryRows,
    academicYears: yearRows,
  };
}

export type ExamSearchParams = {
  q?: string;
  gradeId?: number;
  classId?: number;
  subjectId?: number;
  categoryId?: number;
  academicYear?: number;
  semester?: string;
  hasAnswer?: boolean;
  includeHidden?: boolean;
  visibility?: "all" | "visible" | "hidden";
  sort?: "newest" | "updated" | "popular" | "year_desc" | "year_asc";
  page?: number;
  pageSize?: number;
  userId?: string;
};

export async function queryExams(params: ExamSearchParams): Promise<{
  items: ExamListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 12));
  const offset = (page - 1) * pageSize;

  const conditions: SQL[] = [];

  if (!params.includeHidden) {
    conditions.push(eq(exams.isVisible, true));
  } else if (params.visibility === "visible") {
    conditions.push(eq(exams.isVisible, true));
  } else if (params.visibility === "hidden") {
    conditions.push(eq(exams.isVisible, false));
  }

  if (params.gradeId) conditions.push(eq(exams.gradeId, params.gradeId));
  if (params.classId) conditions.push(eq(exams.classId, params.classId));
  if (params.subjectId) conditions.push(eq(exams.subjectId, params.subjectId));
  if (params.categoryId)
    conditions.push(eq(exams.categoryId, params.categoryId));
  if (params.academicYear)
    conditions.push(eq(exams.academicYear, params.academicYear));
  if (params.semester) conditions.push(eq(exams.semester, params.semester));
  if (params.hasAnswer) conditions.push(eq(exams.hasAnswer, true));

  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    const tokens = trimmedQ.split(/\s+/).filter(Boolean).slice(0, 5);
    for (const token of tokens) {
      const pattern = `%${token}%`;
      const maybeYear = Number(token);
      const tokenClauses: SQL[] = [
        ilike(exams.title, pattern),
        ilike(exams.description, pattern),
        ilike(subjects.name, pattern),
        ilike(grades.name, pattern),
        ilike(examCategories.name, pattern),
        ilike(exams.semester, pattern),
      ];
      if (Number.isInteger(maybeYear) && maybeYear >= 90 && maybeYear <= 200) {
        tokenClauses.push(eq(exams.academicYear, maybeYear));
      }
      const combined = or(...tokenClauses);
      if (combined) conditions.push(combined);
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  let orderByClauses;
  switch (params.sort) {
    case "updated":
      orderByClauses = [desc(exams.updatedAt), desc(exams.createdAt)];
      break;
    case "popular":
      orderByClauses = [desc(exams.downloadCount), desc(exams.createdAt)];
      break;
    case "year_desc":
      orderByClauses = [
        desc(exams.academicYear),
        desc(exams.semester),
        desc(exams.createdAt),
      ];
      break;
    case "year_asc":
      orderByClauses = [
        asc(exams.academicYear),
        asc(exams.semester),
        desc(exams.createdAt),
      ];
      break;
    case "newest":
    default:
      orderByClauses = [desc(exams.createdAt)];
      break;
  }

  const [countResult, rows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(exams)
      .innerJoin(grades, eq(exams.gradeId, grades.id))
      .innerJoin(subjects, eq(exams.subjectId, subjects.id))
      .innerJoin(examCategories, eq(exams.categoryId, examCategories.id))
      .where(whereClause),
    db
      .select({
        exam: exams,
        grade: { id: grades.id, name: grades.name, level: grades.level },
        schoolClass: { id: classes.id, name: classes.name },
        subject: {
          id: subjects.id,
          name: subjects.name,
          color: subjects.color,
          code: subjects.code,
        },
        category: { id: examCategories.id, name: examCategories.name },
        uploader: { id: users.id, name: users.name },
      })
      .from(exams)
      .innerJoin(grades, eq(exams.gradeId, grades.id))
      .innerJoin(subjects, eq(exams.subjectId, subjects.id))
      .innerJoin(examCategories, eq(exams.categoryId, examCategories.id))
      .leftJoin(classes, eq(exams.classId, classes.id))
      .leftJoin(users, eq(exams.uploaderId, users.id))
      .where(whereClause)
      .orderBy(...orderByClauses)
      .limit(pageSize)
      .offset(offset),
  ]);

  const total = countResult[0]?.count ?? 0;

  let favSet = new Set<string>();
  if (params.userId && rows.length > 0) {
    const examIds = rows.map((r) => r.exam.id);
    const favRows = await db
      .select({ examId: favorites.examId })
      .from(favorites)
      .where(
        and(
          eq(favorites.userId, params.userId),
          inArray(favorites.examId, examIds)
        )
      );
    favSet = new Set(favRows.map((f) => f.examId));
  }

  const items: ExamListItem[] = rows.map((r) => ({
    id: r.exam.id,
    title: r.exam.title,
    description: r.exam.description,
    academicYear: r.exam.academicYear,
    semester: r.exam.semester,
    hasAnswer: r.exam.hasAnswer,
    pageCount: r.exam.pageCount,
    answerPageCount: r.exam.answerPageCount,
    downloadCount: r.exam.downloadCount,
    viewCount: r.exam.viewCount,
    isVisible: r.exam.isVisible,
    questionFileName: r.exam.questionFileName,
    questionFileSize: r.exam.questionFileSize,
    answerFileName: r.exam.answerFileName,
    answerFileSize: r.exam.answerFileSize,
    createdAt: r.exam.createdAt.toISOString(),
    updatedAt: r.exam.updatedAt.toISOString(),
    grade: r.grade,
    schoolClass: r.schoolClass?.id ? r.schoolClass : null,
    subject: r.subject,
    category: r.category,
    uploader: r.uploader?.id ? r.uploader : null,
    isFavorited: favSet.has(r.exam.id),
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getExamById(
  id: string,
  options: { userId?: string; includeHidden?: boolean } = {}
): Promise<ExamListItem | null> {
  const rows = await db
    .select({
      exam: exams,
      grade: { id: grades.id, name: grades.name, level: grades.level },
      schoolClass: { id: classes.id, name: classes.name },
      subject: {
        id: subjects.id,
        name: subjects.name,
        color: subjects.color,
        code: subjects.code,
      },
      category: { id: examCategories.id, name: examCategories.name },
      uploader: { id: users.id, name: users.name },
    })
    .from(exams)
    .innerJoin(grades, eq(exams.gradeId, grades.id))
    .innerJoin(subjects, eq(exams.subjectId, subjects.id))
    .innerJoin(examCategories, eq(exams.categoryId, examCategories.id))
    .leftJoin(classes, eq(exams.classId, classes.id))
    .leftJoin(users, eq(exams.uploaderId, users.id))
    .where(eq(exams.id, id))
    .limit(1);

  const r = rows[0];
  if (!r) return null;
  if (!r.exam.isVisible && !options.includeHidden) return null;

  let isFavorited = false;
  if (options.userId) {
    const fav = await db
      .select({ id: favorites.id })
      .from(favorites)
      .where(
        and(eq(favorites.userId, options.userId), eq(favorites.examId, r.exam.id))
      )
      .limit(1);
    isFavorited = fav.length > 0;
  }

  return {
    id: r.exam.id,
    title: r.exam.title,
    description: r.exam.description,
    academicYear: r.exam.academicYear,
    semester: r.exam.semester,
    hasAnswer: r.exam.hasAnswer,
    pageCount: r.exam.pageCount,
    answerPageCount: r.exam.answerPageCount,
    downloadCount: r.exam.downloadCount,
    viewCount: r.exam.viewCount,
    isVisible: r.exam.isVisible,
    questionFileName: r.exam.questionFileName,
    questionFileSize: r.exam.questionFileSize,
    answerFileName: r.exam.answerFileName,
    answerFileSize: r.exam.answerFileSize,
    createdAt: r.exam.createdAt.toISOString(),
    updatedAt: r.exam.updatedAt.toISOString(),
    grade: r.grade,
    schoolClass: r.schoolClass?.id ? r.schoolClass : null,
    subject: r.subject,
    category: r.category,
    uploader: r.uploader?.id ? r.uploader : null,
    isFavorited,
  };
}
