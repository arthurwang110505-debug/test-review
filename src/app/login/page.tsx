import React from "react";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Eye,
  FileCheck2,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { config, isGoogleOAuthConfigured } from "@/lib/config";
import { AUTH_ERROR_MESSAGES } from "@/lib/format";
import { BrandLogo } from "@/components/BrandLogo";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  const sp = await searchParams;
  const errorKey = sp.error || "";
  const initialError = errorKey
    ? AUTH_ERROR_MESSAGES[errorKey] || "登入失敗，請稍後再試。"
    : null;
  const nextPath =
    sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//")
      ? sp.next
      : "/";

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F8FA] relative">
      {/* Left: Editorial Campus Library Backdrop */}
      <div className="relative lg:w-[54%] xl:w-[56%] min-h-[190px] lg:min-h-screen overflow-hidden flex flex-col justify-between px-6 py-5 sm:p-10 lg:p-14 text-white">
        <img
          src="/images/campus-hero.png"
          alt="校內圖書館閱覽大廳"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#0F2340]/90 via-[#163052]/80 to-[#0D1B2E]/90"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <BrandLogo className="h-10 w-10" inverted />
          <div>
            <p className="text-base font-bold tracking-tight">
              {config.siteTitle}
            </p>
            <p className="text-xs text-blue-100/80">{config.schoolName}</p>
          </div>
        </div>

        <div className="relative z-10 mt-4 mb-2 lg:my-0 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-xs font-medium text-amber-200 mb-3 lg:mb-5">
            <ShieldCheck className="h-3.5 w-3.5" />
            僅限本校師生帳號授權使用・非公開題庫
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-tight mb-4">
            校內考古題下載與列印平台
          </h1>
          <p className="text-xs sm:text-base text-slate-200/90 leading-relaxed max-w-lg">
            集中收錄本校各年級、各學科歷屆段考、期中期末考與模擬考試題及參考答案卷。所有 PDF 檔案皆受權限保護，確保校內教學資源安全流轉。
          </p>

          <div className="hidden sm:grid grid-cols-3 gap-3 mt-8">
            <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5">
              <FileCheck2 className="h-5 w-5 text-amber-300 mb-2" />
              <p className="text-xs font-semibold">PDF 線上預覽</p>
              <p className="text-[11px] text-slate-200/75 mt-0.5">
                題目與答案即時切換
              </p>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5">
              <Printer className="h-5 w-5 text-amber-300 mb-2" />
              <p className="text-xs font-semibold">A4 黑白列印</p>
              <p className="text-[11px] text-slate-200/75 mt-0.5">
                指定頁數・原比例排版
              </p>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5">
              <ShieldCheck className="h-5 w-5 text-amber-300 mb-2" />
              <p className="text-xs font-semibold">短效簽章防護</p>
              <p className="text-[11px] text-slate-200/75 mt-0.5">
                嚴禁未授權直接下載
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-300/75 hidden lg:block">
          ※ 未登入者無法瀏覽或下載任何考古題內容。如需開通權限或回報試題勘誤，請洽詢{config.schoolName}。
        </p>
      </div>

      {/* Right: Auth Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14 pb-24 lg:pb-14">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-[#1E3A5F] border border-blue-100 text-xs font-medium mb-3">
              限{" "}
              {config.allowedDomains.map((d) => `@${d}`).join(" / ")}{" "}
              帳號登入
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              師生身分驗證
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              請登入您的學校帳號以瀏覽、下載與列印歷屆試題。
            </p>
          </div>

          <LoginForm
            allowedDomains={config.allowedDomains}
            enableLocalAuth={config.enableLocalAuth}
            enablePreviewEntry={config.enablePreviewEntry}
            googleConfigured={isGoogleOAuthConfigured()}
            initialError={initialError}
            nextPath={nextPath}
          />

          <p className="mt-6 text-[11px] text-slate-400 leading-relaxed text-center">
            系統將於後端嚴格驗證 Email 網域與驗證狀態。非本校網域帳號（例如一般個人 Gmail）將一律拒絕存取。
          </p>
        </div>
      </div>

      {/* =====================================================================
          臨時測試預覽入口（位於登入頁右下角）
          正式上線前：可設環境變數 ENABLE_PREVIEW_ENTRY=false 或直接刪除此區塊
          採用原生 HTML POST 表單，不依賴前端 hydration，確保點擊必定有效進入！
         ===================================================================== */}
      {config.enablePreviewEntry && (
        <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[100]">
          <form action="/api/auth/preview" method="POST">
            <button
              type="submit"
              data-testid="quick-preview-btn"
              className="group inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#1E3A5F] text-slate-800 hover:text-white border border-slate-300 hover:border-[#1E3A5F] shadow-lg shadow-slate-900/15 text-xs sm:text-sm font-semibold transition-all cursor-pointer active:scale-[0.98]"
            >
              <Eye className="h-4 w-4 text-amber-600 group-hover:text-amber-300 shrink-0" />
              <span>快速預覽考古題</span>
              <span className="hidden sm:inline text-[11px] font-normal text-slate-500 group-hover:text-blue-100">
                （測試免登入）
              </span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 shrink-0" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
