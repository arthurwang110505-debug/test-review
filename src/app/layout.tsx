import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: {
    default: `${config.siteTitle}｜${config.schoolName}`,
    template: `%s｜${config.siteTitle}`,
  },
  description:
    "校內專屬考古題下載與列印平台，僅限本校師生帳號登入使用，提供 PDF 線上預覽、答案卷下載與 A4 黑白列印。",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-TW">
      <body className="min-h-screen bg-[#F7F8FA] text-slate-900 antialiased selection:bg-blue-100 selection:text-slate-900">
        {children}
      </body>
    </html>
  );
}
