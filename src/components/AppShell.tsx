"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  ChevronDown,
  Download,
  FileSearch,
  Home,
  LogOut,
  Menu,
  ShieldCheck,
  X,
  Eye,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export type ShellUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: "student" | "admin";
  authProvider: "google" | "local" | "preview" | "oidc";
  department?: string | null;
};

export function AppShell({
  user,
  schoolName,
  siteTitle,
  children,
}: {
  user: ShellUser;
  schoolName: string;
  siteTitle: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navItems = [
    { href: "/", label: "首頁", icon: Home, active: pathname === "/" },
    {
      href: "/exams",
      label: "考古題庫",
      icon: FileSearch,
      active: pathname.startsWith("/exams"),
    },
    {
      href: "/collections",
      label: "個人收藏",
      icon: Bookmark,
      active: pathname.startsWith("/collections"),
    },
    ...(user.role === "admin"
      ? [
          {
            href: "/admin",
            label: "管理後台",
            icon: ShieldCheck,
            active: pathname.startsWith("/admin"),
          },
        ]
      : []),
  ];

  const initials = (user.name || user.email || "U").slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA]">
      {user.authProvider === "preview" && (
        <div className="print-hide bg-amber-50 border-b border-amber-200/80 text-amber-900 text-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Eye className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span className="truncate">
                <strong>測試預覽模式</strong>：您正透過登入頁右下角臨時入口以一般學生身分瀏覽考古題（正式上線前可將環境變數{" "}
                <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-[11px]">
                  ENABLE_PREVIEW_ENTRY=false
                </code>{" "}
                關閉或移除）。
              </span>
            </div>
            <form action="/api/auth/logout" method="POST" className="shrink-0">
              <button
                type="submit"
                className="text-amber-900 underline underline-offset-2 hover:text-amber-950 font-medium cursor-pointer whitespace-nowrap"
              >
                離開預覽
              </button>
            </form>
          </div>
        </div>
      )}

      <header className="print-hide sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Brand + Desktop Nav */}
          <div className="flex items-center gap-6 lg:gap-8 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 shrink-0 group focus:outline-none"
            >
              <BrandLogo className="h-9 w-9 transition-transform group-hover:scale-[1.03]" />
              <div className="flex flex-col leading-tight">
                <span className="text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap">
                  {siteTitle}
                </span>
                <span className="text-[11px] text-slate-500 whitespace-nowrap hidden sm:block">
                  {schoolName}
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1" aria-label="主導覽">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      item.active
                        ? "bg-[#1E3A5F]/10 text-[#1E3A5F]"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: User Menu + Mobile Button */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-7 w-7 rounded-full object-cover border border-slate-200"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="h-7 w-7 rounded-full bg-[#1E3A5F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                )}
                <span className="hidden sm:inline text-sm font-medium text-slate-800 max-w-[120px] truncate">
                  {user.name}
                </span>
                {user.role === "admin" && (
                  <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                    管理員
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-xl bg-white border border-slate-200 shadow-lg shadow-slate-900/5 py-1.5 z-50"
                >
                  <div className="px-3.5 py-2.5 border-b border-slate-100">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {user.name}
                      </p>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                          user.role === "admin"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {user.role === "admin"
                          ? "管理員"
                          : user.authProvider === "preview"
                            ? "預覽帳號"
                            : "校內成員"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {user.email}
                    </p>
                    {user.department && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {user.department}
                      </p>
                    )}
                  </div>

                  <div className="py-1">
                    <Link
                      href="/collections"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Bookmark className="h-4 w-4 text-slate-400" />
                      我的收藏清單
                    </Link>
                    <Link
                      href="/collections?tab=downloads"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-4 w-4 text-slate-400" />
                      個人下載紀錄
                    </Link>
                    {user.role === "admin" && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-indigo-700 hover:bg-indigo-50/70 font-medium"
                      >
                        <ShieldCheck className="h-4 w-4 text-indigo-600" />
                        進入管理後台
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-1">
                    <form action="/api/auth/logout" method="POST">
                      <button
                        type="submit"
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-rose-600 hover:bg-rose-50 cursor-pointer text-left"
                      >
                        <LogOut className="h-4 w-4" />
                        登出帳號
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="md:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              aria-label="切換選單"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileOpen && (
          <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1 shadow-md">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    item.active
                      ? "bg-[#1E3A5F]/10 text-[#1E3A5F]"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      <main className="flex-1 w-full">{children}</main>

      <footer className="print-hide mt-12 border-t border-slate-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {schoolName}・{siteTitle}
            。本平台所有試題與答案卷僅限本校授權師生內部學習使用。
          </p>
          <p className="text-slate-400">受權限保護之私有題庫系統</p>
        </div>
      </footer>
    </div>
  );
}
