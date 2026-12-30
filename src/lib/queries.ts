import { loadStore, mutateStore, type ExamRecord, type StoreData } from "./store";

/**
 * 考卷查詢層（檔案型 store，無資料庫）。
 * 對外維持與先前 Drizzle 版本相同的函式簽名與回傳形狀。
 */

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
  uploader: { email: string } | null;
  isFavorited: boolean;
};

function bySortOrder<T extends { sortOrder: number; id: number }>(a: T, b: T): number {
  return a.sortOrder - b.sortOrder || a.id - b.id;
}

export function getTaxonomies(includeCounts = false) {
  const store = loadStore();
  const grades = [...store.grades].sort(bySortOrder);
  const classes = [...store.classes]
    .sort((a, b) => {
      const ga = store.grades.find((g) => g.id === a.gradeId);
      const gb = store.grades.find((g) => g.id === b.gradeId);
      return (
        (ga?.sortOrder ?? 999) - (gb?.sortOrder ?? 999) ||
        a.sortOrder - b.sortOrder ||
        a.id - b.id
      );
    })
    .map((c) => ({
      ...c,
      gradeName: store.grades.find((g) => g.id === c.gradeId)?.name ?? "",
    }));
  const subjects = [...store.subjects].sort(bySortOrder);
  const categories = [...store.categories].sort(bySortOrder);
  const academicYears = [...store.academicYears].sort(
    (a, b) => b.year - a.year || a.sortOrder - b.sortOrder || a.id - b.id
  );

  if (!includeCounts) {
    return { grades, classes, subjects, categories, academicYears };
  }

  const visible = store.exams.filter((e) => e.isVisible);
  const countBy = (key: "gradeId" | "subjectId") => {
    const map = new Map<number, number>();
    for (const e of visible) map.set(e[key], (map.get(e[key]) ?? 0) + 1);
    return map;
  };
  const gradeCounts = countBy("gradeId");
  const subjectCounts = countBy("subjectId");

  return {
    grades: grades.map((g) => ({ ...g, examCount: gradeCounts.get(g.id) ?? 0 })),
    classes,
    subjects: subjects.map((s) => ({ ...s, examCount: subjectCounts.get(s.id) ?? 0 })),
    categories,
    academicYears,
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
  email?: string;
};

function toListItem(
  exam: ExamRecord,
  store: StoreData,
  favSet: Set<string>
): ExamListItem | null {
  const grade = store.grades.find((g) => g.id === exam.gradeId);
  const subject = store.subjects.find((s) => s.id === exam.subjectId);
  const category = store.categories.find((c) => c.id === exam.categoryId);
  if (!grade || !subject || !category) return null;
  const schoolClass = exam.classId
    ? store.classes.find((c) => c.id === exam.classId) ?? null
    : null;

  return {
    id: exam.id,
    title: exam.title,
    description: exam.description,
    academicYear: exam.academicYear,
    semester: exam.semester,
    hasAnswer: exam.hasAnswer,
    pageCount: exam.pageCount,
    answerPageCount: exam.answerPageCount,
    downloadCount: exam.downloadCount,
    viewCount: exam.viewCount,
    isVisible: exam.isVisible,
    questionFileName: exam.questionFileName,
    questionFileSize: exam.questionFileSize,
    answerFileName: exam.answerFileName,
    answerFileSize: exam.answerFileSize,
    createdAt: exam.createdAt,
    updatedAt: exam.updatedAt,
    grade: { id: grade.id, name: grade.name, level: grade.level },
    schoolClass: schoolClass ? { id: schoolClass.id, name: schoolClass.name } : null,
    subject: { id: subject.id, name: subject.name, color: subject.color, code: subject.code },
    category: { id: category.id, name: category.name },
    uploader: exam.uploaderEmail ? { email: exam.uploaderEmail } : null,
    isFavorited: favSet.has(exam.id),
  };
}

function compareExam(
  a: ExamRecord,
  b: ExamRecord,
  sort: ExamSearchParams["sort"]
): number {
  switch (sort) {
    case "updated":
      return b.updatedAt.localeCompare(a.updatedAt) || b.createdAt.localeCompare(a.createdAt);
    case "popular":
      return b.downloadCount - a.downloadCount || b.createdAt.localeCompare(a.createdAt);
    case "year_desc":
      return (
        b.academicYear - a.academicYear ||
        b.semester.localeCompare(a.semester, "zh-Hant") ||
        b.createdAt.localeCompare(a.createdAt)
      );
    case "year_asc":
      return (
        a.academicYear - b.academicYear ||
        a.semester.localeCompare(b.semester, "zh-Hant") ||
        b.createdAt.localeCompare(a.createdAt)
      );
    case "newest":
    default:
      return b.createdAt.localeCompare(a.createdAt);
  }
}

export async function queryExams(params: ExamSearchParams): Promise<{
  items: ExamListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 12));
  const store = loadStore();

  let rows = store.exams.filter((e) => {
    if (!params.includeHidden) {
      if (!e.isVisible) return false;
    } else if (params.visibility === "visible") {
      if (!e.isVisible) return false;
    } else if (params.visibility === "hidden") {
      if (e.isVisible) return false;
    }
    if (params.gradeId && e.gradeId !== params.gradeId) return false;
    if (params.classId && e.classId !== params.classId) return false;
    if (params.subjectId && e.subjectId !== params.subjectId) return false;
    if (params.categoryId && e.categoryId !== params.categoryId) return false;
    if (params.academicYear && e.academicYear !== params.academicYear) return false;
    if (params.semester && e.semester !== params.semester) return false;
    if (params.hasAnswer && !e.hasAnswer) return false;
    return true;
  });

  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    const tokens = trimmedQ.split(/\s+/).filter(Boolean).slice(0, 5);
    rows = rows.filter((e) => {
      const subject = store.subjects.find((s) => s.id === e.subjectId);
      const grade = store.grades.find((g) => g.id === e.gradeId);
      const category = store.categories.find((c) => c.id === e.categoryId);
      const haystacks = [
        e.title,
        e.description ?? "",
        subject?.name ?? "",
        grade?.name ?? "",
        category?.name ?? "",
        e.semester,
      ].map((h) => h.toLowerCase());
      return tokens.every((token) => {
        const t = token.toLowerCase();
        const maybeYear = Number(token);
        if (
          Number.isInteger(maybeYear) &&
          maybeYear >= 90 &&
          maybeYear <= 200 &&
          e.academicYear === maybeYear
        ) {
          return true;
        }
        return haystacks.some((h) => h.includes(t));
      });
    });
  }

  const sorted = [...rows].sort((a, b) => compareExam(a, b, params.sort));
  const total = sorted.length;
  const offset = (page - 1) * pageSize;
  const pageRows = sorted.slice(offset, offset + pageSize);

  const favSet = new Set<string>();
  if (params.email) {
    const ids = new Set(pageRows.map((e) => e.id));
    for (const f of store.favorites) {
      if (f.email === params.email && ids.has(f.examId)) favSet.add(f.examId);
    }
  }

  const items = pageRows
    .map((e) => toListItem(e, store, favSet))
    .filter((x): x is ExamListItem => x !== null);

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
  options: { email?: string; includeHidden?: boolean } = {}
): Promise<ExamListItem | null> {
  const store = loadStore();
  const exam = store.exams.find((e) => e.id === id);
  if (!exam) return null;
  if (!exam.isVisible && !options.includeHidden) return null;

  const favSet = new Set<string>();
  if (options.email) {
    const fav = store.favorites.some(
      (f) => f.email === options.email && f.examId === exam.id
    );
    if (fav) favSet.add(exam.id);
  }
  return toListItem(exam, store, favSet);
}

// ---------------------------------------------------------------------------
// 收藏 / 下載 / 統計輔助（供頁面與 API 共用）
// ---------------------------------------------------------------------------

export function countVisibleExams(): number {
  return loadStore().exams.filter((e) => e.isVisible).length;
}

export function getEmailCounts(email: string): {
  favoriteCount: number;
  downloadCount: number;
} {
  const store = loadStore();
  return {
    favoriteCount: store.favorites.filter((f) => f.email === email).length,
    downloadCount: store.downloads.filter((d) => d.email === email).length,
  };
}

export function incrementViewCount(examId: string): void {
  mutateStore((store) => {
    const exam = store.exams.find((e) => e.id === examId);
    if (exam) exam.viewCount += 1;
  });
}

export type FavoriteRow = {
  favoriteId: string;
  favoritedAt: string;
  exam: ExamRecord;
  grade: { id: number; name: string; level: string };
  schoolClass: { id: number; name: string } | null;
  subject: { id: number; name: string; color: string; code: string | null };
  category: { id: number; name: string };
};

export function listFavoriteRows(email: string): FavoriteRow[] {
  const store = loadStore();
  const rows: FavoriteRow[] = [];
  const sorted = [...store.favorites]
    .filter((f) => f.email === email)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  for (const fav of sorted) {
    const exam = store.exams.find((e) => e.id === fav.examId);
    if (!exam || !exam.isVisible) continue;
    const grade = store.grades.find((g) => g.id === exam.gradeId);
    const subject = store.subjects.find((s) => s.id === exam.subjectId);
    const category = store.categories.find((c) => c.id === exam.categoryId);
    if (!grade || !subject || !category) continue;
    const schoolClass = exam.classId
      ? store.classes.find((c) => c.id === exam.classId) ?? null
      : null;
    rows.push({
      favoriteId: fav.id,
      favoritedAt: fav.createdAt,
      exam,
      grade: { id: grade.id, name: grade.name, level: grade.level },
      schoolClass: schoolClass ? { id: schoolClass.id, name: schoolClass.name } : null,
      subject: {
        id: subject.id,
        name: subject.name,
        color: subject.color,
        code: subject.code,
      },
      category: { id: category.id, name: category.name },
    });
  }
  return rows;
}

export type DownloadRow = {
  id: string;
  fileType: "question" | "answer";
  downloadedAt: string;
  examId: string;
  examTitle: string;
  academicYear: number;
  semester: string;
  isVisible: boolean;
  gradeName: string;
  subjectName: string;
  subjectColor: string;
  categoryName: string;
};

export function listDownloadRows(email: string): DownloadRow[] {
  const store = loadStore();
  const rows: DownloadRow[] = [];
  const sorted = [...store.downloads]
    .filter((d) => d.email === email)
    .sort((a, b) => b.downloadedAt.localeCompare(a.downloadedAt))
    .slice(0, 100);

  for (const d of sorted) {
    const exam = store.exams.find((e) => e.id === d.examId);
    if (!exam) continue;
    rows.push({
      id: d.id,
      fileType: d.fileType,
      downloadedAt: d.downloadedAt,
      examId: exam.id,
      examTitle: exam.title,
      academicYear: exam.academicYear,
      semester: exam.semester,
      isVisible: exam.isVisible,
      gradeName: store.grades.find((g) => g.id === exam.gradeId)?.name ?? "",
      subjectName: store.subjects.find((s) => s.id === exam.subjectId)?.name ?? "",
      subjectColor: store.subjects.find((s) => s.id === exam.subjectId)?.color ?? "indigo",
      categoryName: store.categories.find((c) => c.id === exam.categoryId)?.name ?? "",
    });
  }
  return rows;
}
