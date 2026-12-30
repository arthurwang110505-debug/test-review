#!/usr/bin/env bash
# 初始化檔案型資料（JSON store + 示範 PDF），不需要資料庫。
# 產物：storage/data/store.json 與 storage/pdfs/（皆由 .gitignore 排除，屬執行期資料）
set -euo pipefail
cd "$(dirname "$0")/.."
echo '==> 產生示範資料與 PDF'
npx tsx scripts/seed.ts
