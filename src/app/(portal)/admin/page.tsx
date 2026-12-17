import React from "react";
import { requirePageAdmin } from "@/lib/auth";
import { config } from "@/lib/config";
import { getTaxonomies } from "@/lib/queries";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; edit?: string }>;
}) {
  const admin = await requirePageAdmin();
  const sp = await searchParams;

  const validTabs = ["overview", "exams", "taxonomies", "users", "logs"] as const;
  const initialTab = validTabs.includes(sp.tab as (typeof validTabs)[number])
    ? (sp.tab as (typeof validTabs)[number])
    : "overview";

  const taxonomies = await getTaxonomies(false);

  return (
    <AdminDashboard
      initialTab={initialTab}
      initialEditId={sp.edit}
      initialTaxonomies={{
        grades: taxonomies.grades,
        classes: taxonomies.classes,
        subjects: taxonomies.subjects,
        categories: taxonomies.categories,
        academicYears: taxonomies.academicYears,
      }}
      currentUserId={admin.id}
      primaryDomain={config.primaryDomain}
    />
  );
}
