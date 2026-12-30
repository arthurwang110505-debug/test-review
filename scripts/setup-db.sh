#!/usr/bin/env bash
# 建立資料表並載入示範資料；seed 會嘗試套用 RLS。
# 請先設定 .env 中的 DATABASE_URL。登入不需帳號密碼，本腳本僅載入示範考卷與分類。
set -euo pipefail
cd "$(dirname "$0")/.."
echo '==> 推送資料庫結構（使用 .env 的 DATABASE_URL）'
npx drizzle-kit push
echo '==> 初始化示範資料及嘗試套用 RLS'
npx tsx src/db/seed.ts
