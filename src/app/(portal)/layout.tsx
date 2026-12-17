import React from "react";
import { requirePageUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageUser();

  return (
    <AppShell
      user={{
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        role: user.role,
        authProvider: user.authProvider,
        department: user.department,
      }}
      schoolName={config.schoolName}
      siteTitle={config.siteTitle}
    >
      {children}
    </AppShell>
  );
}
