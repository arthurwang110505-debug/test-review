import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

/**
 * 檔案型資料層（不使用資料庫）：
 * - 所有考卷中繼資料、分類、收藏、下載紀錄都存放在一支 JSON 檔案
 *   （預設 `storage/data/store.json`，路徑見 config.dataDir）。
 * - 本機 / VPS：檔案會持久存在，備份該目錄即可。
 * - Vercel 等 serverless：資料目錄自動改到 /tmp，屬於暫存性質，
 *   重新部署或實例回收後會重置為內建分類與空白題庫（僅適合示範）。
 * - 單機單行程寫入採「讀取 → 修改 → 整檔寫回（temp + rename）」，適合小規模校內使用。
 */

export type Grade = {
  id: number;
  name: string;
  level: string;
  sortOrder: number;
  createdAt: string;
};

export type SchoolClass = {
  id: number;
  gradeId: number;
  name: string;
  sortOrder: number;
  createdAt: string;
};

export type Subject = {
  id: number;
  name: string;
  code: string | null;
  color: string;
  sortOrder: number;
  createdAt: string;
};

export type ExamCategory = {
  id: number;
  name: string;
  sortOrder: number;
  createdAt: string;
};

export type AcademicYear = {
  id: number;
  year: number;
  semester: string;
  label: string;
  isCurrent: boolean;
  sortOrder: number;
  createdAt: string;
};

export type ExamRecord = {
  id: string;
  title: string;
  description: string | null;
  gradeId: number;
  classId: number | null;
  subjectId: number;
  categoryId: number;
  academicYear: number;
  semester: string;
  questionFileKey: string;
  questionFileName: string;
  questionFileSize: number;
  answerFileKey: string | null;
  answerFileName: string | null;
  answerFileSize: number | null;
  hasAnswer: boolean;
  pageCount: number;
  answerPageCount: number;
  uploaderEmail: string | null;
  downloadCount: number;
  viewCount: number;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FavoriteRecord = {
  id: string;
  email: string;
  examId: string;
  createdAt: string;
};

export type DownloadRecord = {
  id: string;
  email: string;
  examId: string;
  fileType: "question" | "answer";
  downloadedAt: string;
};

export type ActivityLogRecord = {
  id: string;
  email: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
};

export type StoreData = {
  version: 1;
  grades: Grade[];
  classes: SchoolClass[];
  subjects: Subject[];
  categories: ExamCategory[];
  academicYears: AcademicYear[];
  exams: ExamRecord[];
  favorites: FavoriteRecord[];
  downloads: DownloadRecord[];
  activityLogs: ActivityLogRecord[];
};

const TAXONOMY_CREATED_AT = "2024-01-01T00:00:00.000Z";

/** 內建預設分類（與原本 seed 的年級/班級/科目/類型相同） */
export function createDefaultStore(): StoreData {
  const gradeSeeds: Omit<Grade, "id" | "createdAt">[] = [
    { name: "國一", level: "國中", sortOrder: 1 },
    { name: "國二", level: "國中", sortOrder: 2 },
    { name: "國三", level: "國中", sortOrder: 3 },
    { name: "高一", level: "高中", sortOrder: 4 },
    { name: "高二", level: "高中", sortOrder: 5 },
    { name: "高三", level: "高中", sortOrder: 6 },
  ];
  const grades: Grade[] = gradeSeeds.map((g, i) => ({
    ...g,
    id: i + 1,
    createdAt: TAXONOMY_CREATED_AT,
  }));

  const classNames = ["忠班", "孝班", "仁班", "愛班"];
  const classes: SchoolClass[] = [];
  grades.forEach((grade) => {
    classNames.forEach((name, idx) => {
      classes.push({
        id: classes.length + 1,
        gradeId: grade.id,
        name,
        sortOrder: idx + 1,
        createdAt: TAXONOMY_CREATED_AT,
      });
    });
  });

  const subjectSeeds: Omit<Subject, "id" | "createdAt">[] = [
    { name: "國文", code: "CHI", color: "rose", sortOrder: 1 },
    { name: "英文", code: "ENG", color: "blue", sortOrder: 2 },
    { name: "數學", code: "MATH", color: "indigo", sortOrder: 3 },
    { name: "自然", code: "SCI", color: "emerald", sortOrder: 4 },
    { name: "社會", code: "SOC", color: "amber", sortOrder: 5 },
    { name: "物理", code: "PHY", color: "cyan", sortOrder: 6 },
    { name: "化學", code: "CHE", color: "violet", sortOrder: 7 },
    { name: "生物", code: "BIO", color: "teal", sortOrder: 8 },
    { name: "地理", code: "GEO", color: "orange", sortOrder: 9 },
    { name: "歷史", code: "HIS", color: "amber", sortOrder: 10 },
    { name: "公民", code: "CIV", color: "slate", sortOrder: 11 },
  ];
  const subjects: Subject[] = subjectSeeds.map((s, i) => ({
    ...s,
    id: i + 1,
    createdAt: TAXONOMY_CREATED_AT,
  }));

  const categorySeeds: Omit<ExamCategory, "id" | "createdAt">[] = [
    { name: "第一次段考", sortOrder: 1 },
    { name: "第二次段考", sortOrder: 2 },
    { name: "期中考", sortOrder: 3 },
    { name: "期末考", sortOrder: 4 },
    { name: "模擬考", sortOrder: 5 },
    { name: "其他", sortOrder: 6 },
  ];
  const categories: ExamCategory[] = categorySeeds.map((c, i) => ({
    ...c,
    id: i + 1,
    createdAt: TAXONOMY_CREATED_AT,
  }));

  const academicYears: AcademicYear[] = [
    { year: 113, semester: "上學期", label: "113學年度 上學期", isCurrent: true, sortOrder: 1 },
    { year: 112, semester: "下學期", label: "112學年度 下學期", isCurrent: false, sortOrder: 2 },
    { year: 112, semester: "上學期", label: "112學年度 上學期", isCurrent: false, sortOrder: 3 },
    { year: 111, semester: "全學年", label: "111學年度 全學年", isCurrent: false, sortOrder: 4 },
    { year: 111, semester: "下學期", label: "111學年度 下學期", isCurrent: false, sortOrder: 5 },
  ].map((y, i) => ({ ...y, id: i + 1, createdAt: TAXONOMY_CREATED_AT }));

  return {
    version: 1,
    grades,
    classes,
    subjects,
    categories,
    academicYears,
    exams: [],
    favorites: [],
    downloads: [],
    activityLogs: [],
  };
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function storeFilePath(): string {
  return path.join(config.dataDir, "store.json");
}

/** 讀取資料檔；不存在或損壞時回傳內建預設資料（不直接覆寫原檔） */
export function loadStore(): StoreData {
  try {
    const raw = fs.readFileSync(storeFilePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const fallback = createDefaultStore();
    return {
      version: 1,
      grades: Array.isArray(parsed.grades) && parsed.grades.length ? parsed.grades : fallback.grades,
      classes: Array.isArray(parsed.classes) && parsed.classes.length ? parsed.classes : fallback.classes,
      subjects: Array.isArray(parsed.subjects) && parsed.subjects.length ? parsed.subjects : fallback.subjects,
      categories: Array.isArray(parsed.categories) && parsed.categories.length ? parsed.categories : fallback.categories,
      academicYears:
        Array.isArray(parsed.academicYears) && parsed.academicYears.length
          ? parsed.academicYears
          : fallback.academicYears,
      exams: Array.isArray(parsed.exams) ? parsed.exams : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      downloads: Array.isArray(parsed.downloads) ? parsed.downloads : [],
      activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
    };
  } catch {
    return createDefaultStore();
  }
}

/** 整檔寫回（temp + rename，避免寫一半損壞）；失敗僅記錄，不中斷請求 */
export function saveStore(store: StoreData): void {
  try {
    const file = storeFilePath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
    fs.renameSync(tmp, file);
  } catch (err) {
    console.error("[store] failed to save store.json:", err);
  }
}

/** 讀取 → 修改 → 寫回的原子（單行程）更新 */
export function mutateStore<T>(fn: (store: StoreData) => T): T {
  const store = loadStore();
  const result = fn(store);
  saveStore(store);
  return result;
}

export function findExam(id: string): ExamRecord | null {
  return loadStore().exams.find((e) => e.id === id) ?? null;
}

export function appendActivity(entry: Omit<ActivityLogRecord, "id" | "createdAt">): void {
  try {
    mutateStore((store) => {
      store.activityLogs.push({ ...entry, id: newId(), createdAt: nowIso() });
      if (store.activityLogs.length > 500) {
        store.activityLogs = store.activityLogs.slice(-500);
      }
    });
  } catch (err) {
    console.error("[store] failed to append activity log:", err);
  }
}
