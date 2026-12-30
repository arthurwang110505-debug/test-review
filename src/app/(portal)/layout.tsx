import React from "react";
import { isAuthorEmail, requirePageEmail } from "@/lib/auth";
import { config } from "@/lib/config";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const email = await requirePageEmail();

  return (
    <AppShell
      user={{
        email,
        isAuthor: isAuthorEmail(email),
      }}
      schoolName={config.schoolName}
      siteTitle={config.siteTitle}
      uploadFormUrl={config.uploadFormUrl}
    >
      {children}
    </AppShell>
  );
}
