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

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    avatarUrl: text("avatar_url"),
    role: text("role", { enum: ["student", "admin"] })
      .notNull()
      .default("student"),
    authProvider: text("auth_provider", {
      enum: ["google", "local", "preview", "oidc"],
    })
      .notNull()
      .default("google"),
    providerId: text("provider_id"),
    passwordHash: text("password_hash"),
    emailVerified: boolean("email_verified").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    department: text("department"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("users_role_idx").on(table.role),
    index("users_is_active_idx").on(table.isActive),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ]
);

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
    uploaderId: uuid("uploader_id").references(() => users.id, {
      onDelete: "set null",
    }),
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
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("favorites_user_exam_uidx").on(table.userId, table.examId),
    index("favorites_user_id_idx").on(table.userId),
  ]
);

export const downloads = pgTable(
  "downloads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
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
    index("downloads_user_id_idx").on(table.userId, table.downloadedAt),
    index("downloads_exam_id_idx").on(table.examId),
  ]
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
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
    index("activity_logs_user_idx").on(table.userId),
  ]
);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  uploadedExams: many(exams),
  favorites: many(favorites),
  downloads: many(downloads),
  activityLogs: many(activityLogs),
}));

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
  uploader: one(users, { fields: [exams.uploaderId], references: [users.id] }),
  favorites: many(favorites),
  downloads: many(downloads),
}));

export const favoritesRelations = relations(favorites, ({ one }) => ({
  user: one(users, { fields: [favorites.userId], references: [users.id] }),
  exam: one(exams, { fields: [favorites.examId], references: [exams.id] }),
}));

export const downloadsRelations = relations(downloads, ({ one }) => ({
  user: one(users, { fields: [downloads.userId], references: [users.id] }),
  exam: one(exams, { fields: [downloads.examId], references: [exams.id] }),
}));

export type UserRecord = typeof users.$inferSelect;
export type SafeUser = Omit<UserRecord, "passwordHash">;
export type ExamRecord = typeof exams.$inferSelect;
export type GradeRecord = typeof grades.$inferSelect;
export type ClassRecord = typeof classes.$inferSelect;
export type SubjectRecord = typeof subjects.$inferSelect;
export type ExamCategoryRecord = typeof examCategories.$inferSelect;
export type AcademicYearRecord = typeof academicYears.$inferSelect;
