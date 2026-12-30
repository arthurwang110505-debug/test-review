import React from "react";
import { redirect } from "next/navigation";
import { isAuthorEmail, requirePageEmail } from "@/lib/auth";
import { config } from "@/lib/config";
import { getTaxonomies } from "@/lib/queries";
import { AuthorUploadForm } from "@/components/AuthorUploadForm";

export const dynamic = "force-dynamic";

/**
 * 網站製作者專用上傳頁：未列入任何選單，非 AUTHOR_EMAIL 登入者會被導回首頁。
 * 這不是管理後台（無使用者管理、統計、分類 CRUD 或活動紀錄頁面）。
 */
export default async function UploadPage() {
  const email = await requirePageEmail();
  if (!isAuthorEmail(email)) {
    redirect("/?error=forbidden");
  }

  const taxonomies = await getTaxonomies(false);

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <AuthorUploadForm
        taxonomies={{
          grades: taxonomies.grades,
          classes: taxonomies.classes,
          subjects: taxonomies.subjects,
          categories: taxonomies.categories,
          academicYears: taxonomies.academicYears,
        }}
        authorEmail={email}
        uploadFormUrl={config.uploadFormUrl}
      />
    </div>
  );
}
