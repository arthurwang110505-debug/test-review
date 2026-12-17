import React from "react";
import Link from "next/link";
import { FileQuestion, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-xs">
        <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <FileQuestion className="h-6 w-6 text-slate-500" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 mb-2">
          找不到您要存取的頁面
        </h1>
        <p className="text-sm text-slate-500 mb-6 leading-relaxed">
          該份考古題可能已被移除、設為隱藏，或您輸入的網址不正確。
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E3A5F] hover:bg-[#152A45] text-white text-sm font-semibold"
        >
          <Home className="h-4 w-4" />
          返回首頁
        </Link>
      </div>
    </div>
  );
}
