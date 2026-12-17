import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  examCategories,
  exams,
  grades,
  subjects,
  users,
} from "@/db/schema";
import { requireApiAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await requireApiAdmin();
  if (error) return error;

  const [
    examAgg,
    userAgg,
    bySubject,
    byGrade,
    recentUploads,
    recentLogs,
  ] = await Promise.all([
    db
      .select({
        totalExams: sql<number>`count(*)::int`,
        visibleExams: sql<number>`count(*) filter (where ${exams.isVisible} = true)::int`,
        hiddenExams: sql<number>`count(*) filter (where ${exams.isVisible} = false)::int`,
        withAnswer: sql<number>`count(*) filter (where ${exams.hasAnswer} = true)::int`,
        totalDownloads: sql<number>`coalesce(sum(${exams.downloadCount}), 0)::int`,
      })
      .from(exams),
    db
      .select({
        totalUsers: sql<number>`count(*)::int`,
        activeUsers: sql<number>`count(*) filter (where ${users.isActive} = true)::int`,
        adminUsers: sql<number>`count(*) filter (where ${users.role} = 'admin')::int`,
      })
      .from(users),
    db
      .select({
        id: subjects.id,
        name: subjects.name,
        color: subjects.color,
        count: sql<number>`count(${exams.id})::int`,
      })
      .from(subjects)
      .leftJoin(exams, eq(exams.subjectId, subjects.id))
      .groupBy(subjects.id, subjects.name, subjects.color)
      .orderBy(desc(sql`count(${exams.id})`), subjects.sortOrder),
    db
      .select({
        id: grades.id,
        name: grades.name,
        count: sql<number>`count(${exams.id})::int`,
      })
      .from(grades)
      .leftJoin(exams, eq(exams.gradeId, grades.id))
      .groupBy(grades.id, grades.name, grades.sortOrder)
      .orderBy(grades.sortOrder),
    db
      .select({
        id: exams.id,
        title: exams.title,
        academicYear: exams.academicYear,
        semester: exams.semester,
        hasAnswer: exams.hasAnswer,
        isVisible: exams.isVisible,
        downloadCount: exams.downloadCount,
        createdAt: exams.createdAt,
        gradeName: grades.name,
        subjectName: subjects.name,
        subjectColor: subjects.color,
        categoryName: examCategories.name,
        uploaderName: users.name,
      })
      .from(exams)
      .innerJoin(grades, eq(exams.gradeId, grades.id))
      .innerJoin(subjects, eq(exams.subjectId, subjects.id))
      .innerJoin(examCategories, eq(exams.categoryId, examCategories.id))
      .leftJoin(users, eq(exams.uploaderId, users.id))
      .orderBy(desc(exams.createdAt))
      .limit(8),
    db
      .select({
        id: activityLogs.id,
        action: activityLogs.action,
        targetType: activityLogs.targetType,
        targetId: activityLogs.targetId,
        metadata: activityLogs.metadata,
        ipAddress: activityLogs.ipAddress,
        createdAt: activityLogs.createdAt,
        userName: users.name,
        userEmail: users.email,
      })
      .from(activityLogs)
      .leftJoin(users, eq(activityLogs.userId, users.id))
      .orderBy(desc(activityLogs.createdAt))
      .limit(10),
  ]);

  return NextResponse.json({
    summary: {
      ...(examAgg[0] ?? {
        totalExams: 0,
        visibleExams: 0,
        hiddenExams: 0,
        withAnswer: 0,
        totalDownloads: 0,
      }),
      ...(userAgg[0] ?? {
        totalUsers: 0,
        activeUsers: 0,
        adminUsers: 0,
      }),
    },
    bySubject,
    byGrade,
    recentUploads: recentUploads.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
    recentLogs: recentLogs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  });
}
