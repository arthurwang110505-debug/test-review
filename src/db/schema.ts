import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  serial,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

/**
 * 資料結構（已簡化）：
 * - 已刪除 users / sessions 資料表：平台不再有帳號、密碼或登入 session。
 * - 登入僅靠 Cookie 內的 Email（`@st.fhjh.tp.edu.tw`），
 *   因此收藏 / 下載紀錄改以 `email` 字串欄位區分使用者。
 * - 考古題由網站製作者統一上傳，`uploader_email` 只記錄上傳者 Email。
 */

export const grades = pgTable("grades", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  level: text("level").notNull().default("高中"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const classes = pgTable(
  "classes",
  {
    id: serial("id").primaryKey(),
    gradeId: integer("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("classes_grade_name_uidx").on(table.gradeId, table.name),
  ]
);

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  code: text("code"),
  color: text("color").notNull().default("indigo"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const examCategories = pgTable("exam_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const academicYears = pgTable(
  "academic_years",
  {
    id: serial("id").primaryKey(),
    year: integer("year").notNull(),
    semester: text("semester").notNull(),
    label: text("label").notNull().unique(),
    isCurrent: boolean("is_current").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("academic_years_year_semester_uidx").on(
      table.year,
      table.semester
    ),
  ]
);

export const exams = pgTable(
  "exams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    gradeId: integer("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "restrict" }),
    classId: integer("class_id").references(() => classes.id, {
      onDelete: "set null",
    }),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => examCategories.id, { onDelete: "restrict" }),
    academicYear: integer("academic_year").notNull(),
    semester: text("semester").notNull(),
    questionFileKey: text("question_file_key").notNull(),
    questionFileName: text("question_file_name").notNull(),
    questionFileSize: integer("question_file_size").notNull().default(0),
    answerFileKey: text("answer_file_key"),
    answerFileName: text("answer_file_name"),
    answerFileSize: integer("answer_file_size"),
    hasAnswer: boolean("has_answer").notNull().default(false),
    pageCount: integer("page_count").notNull().default(1),
    answerPageCount: integer("answer_page_count").notNull().default(0),
    /** 上傳者 Email（網站製作者；一般使用者投稿透過 Google 表單審核後再上傳） */
    uploaderEmail: text("uploader_email"),
    downloadCount: integer("download_count").notNull().default(0),
    viewCount: integer("view_count").notNull().default(0),
    isVisible: boolean("is_visible").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("exams_visible_created_idx").on(table.isVisible, table.createdAt),
    index("exams_grade_subject_idx").on(table.gradeId, table.subjectId),
    index("exams_year_semester_idx").on(table.academicYear, table.semester),
    index("exams_category_idx").on(table.categoryId),
    index("exams_download_count_idx").on(table.downloadCount),
  ]
);

export const favorites = pgTable(
  "favorites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** 使用者 Email（登入時輸入的 @st.fhjh.tp.edu.tw 信箱） */
    email: text("email").notNull(),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("favorites_email_exam_uidx").on(table.email, table.examId),
    index("favorites_email_idx").on(table.email),
  ]
);

export const downloads = pgTable(
  "downloads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** 使用者 Email（登入時輸入的 @st.fhjh.tp.edu.tw 信箱） */
    email: text("email").notNull(),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    fileType: text("file_type", { enum: ["question", "answer"] })
      .notNull()
      .default("question"),
    downloadedAt: timestamp("downloaded_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("downloads_email_idx").on(table.email, table.downloadedAt),
    index("downloads_exam_id_idx").on(table.examId),
  ]
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** 操作者 Email（未登入遭拒絕時為 null） */
    email: text("email"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("activity_logs_created_idx").on(table.createdAt),
    index("activity_logs_email_idx").on(table.email),
  ]
);

// Relations
export const gradesRelations = relations(grades, ({ many }) => ({
  classes: many(classes),
  exams: many(exams),
}));

export const classesRelations = relations(classes, ({ one, many }) => ({
  grade: one(grades, { fields: [classes.gradeId], references: [grades.id] }),
  exams: many(exams),
}));

export const subjectsRelations = relations(subjects, ({ many }) => ({
  exams: many(exams),
}));

export const examCategoriesRelations = relations(examCategories, ({ many }) => ({
  exams: many(exams),
}));

export const examsRelations = relations(exams, ({ one, many }) => ({
  grade: one(grades, { fields: [exams.gradeId], references: [grades.id] }),
  schoolClass: one(classes, {
    fields: [exams.classId],
    references: [classes.id],
  }),
  subject: one(subjects, {
    fields: [exams.subjectId],
    references: [subjects.id],
  }),
  category: one(examCategories, {
    fields: [exams.categoryId],
    references: [examCategories.id],
  }),
  favorites: many(favorites),
  downloads: many(downloads),
}));

export const favoritesRelations = relations(favorites, ({ one }) => ({
  exam: one(exams, { fields: [favorites.examId], references: [exams.id] }),
}));

export const downloadsRelations = relations(downloads, ({ one }) => ({
  exam: one(exams, { fields: [downloads.examId], references: [exams.id] }),
}));

export type ExamRecord = typeof exams.$inferSelect;
export type GradeRecord = typeof grades.$inferSelect;
export type ClassRecord = typeof classes.$inferSelect;
export type SubjectRecord = typeof subjects.$inferSelect;
export type ExamCategoryRecord = typeof examCategories.$inferSelect;
export type AcademicYearRecord = typeof academicYears.$inferSelect;
export type FavoriteRecord = typeof favorites.$inferSelect;
export type DownloadRecord = typeof downloads.$inferSelect;
