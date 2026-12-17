# 校內考古題下載與列印平台（Campus Past Exam Archive）

專為單一學校師生打造的**私有**考古題管理、預覽、下載與 A4 列印平台。未登入使用者無法進入任何內部頁面，也無法透過直接 URL 存取任何考古題 PDF 或答案卷。

---

## 核心功能一覽

- **嚴格學校帳號驗證**
  - 支援 **Google Workspace OAuth 2.0** 登入（含 CSRF `state` 驗證、`hd` 網域提示）。
  - 後端強制檢查 `email_verified === true` 與 `ALLOWED_SCHOOL_DOMAIN` 環境變數網域（絕不寫死、不只靠前端）。
  - 保留 **校內帳號密碼登入** 作為無 Google Workspace 學校之備援／擴充驗證方式（密碼以 `bcryptjs` 雜湊儲存），資料庫 `auth_provider` 欄位亦預留 `oidc` 擴充。
  - 伺服器端 PostgreSQL `sessions` 資料表管理，採用 `HttpOnly` / `SameSite=Lax` Cookie；登出或帳號遭停用時立即吊銷所有 Session。
- **首頁與多條件搜尋分類**
  - 首頁整合全文搜尋欄、年級快速選擇、常用科目分類、最新上傳考古題、熱門考古題、最近更新考卷與個人收藏入口。
  - 題庫搜尋頁支援關鍵字、年級、班級（聯動年級）、科目、考試類型、學年度、學期、僅顯示附答案卷、排序、卡片／列表檢視、分頁與一鍵清除篩選。
- **PDF 線上預覽與受保護下載**
  - 基於 **PDF.js** 渲染，支援題目卷／答案卷即時切換、上一頁／下一頁與鍵盤 `←` `→`、頁碼跳轉、縮放、符合寬度與全螢幕預覽。
  - 所有 PDF 皆儲存於 `public/` 之外的私有目錄（`storage/pdfs/`），透過 `POST /api/exams/[id]/signed-url` 核發**短效期且綁定單一使用者＋考卷之 HMAC 簽章 Token**，再由後端代理串流。
- **專用 A4 考卷列印系統**
  - 支援一鍵列印、A4 直式（210 × 297 mm）、黑白省墨高對比模式、全部頁面或指定頁數（例如 `1-2, 4`）。
  - 保留原始考卷比例與排版，並於 `@media print` 自動隱藏所有網站導覽列、側邊欄與操作按鈕。
- **個人收藏與下載紀錄**
  - 收藏／移除收藏考古題，並自動追蹤個人下載題目卷與答案卷之歷史紀錄。
- **管理員後台（`/admin`）**
  - 統計總覽：考古題總數、總下載次數、使用者數量、含答案比例、各科目考卷數量長條圖、各年級分布、最近上傳與活動紀錄。
  - 考古題管理：單筆上傳（題目＋答案 PDF，自動解析頁數與 `%PDF-` 檔頭驗證）、編輯、替換／移除答案卷、**批次上傳多份考卷**、一鍵公開／隱藏、刪除。
  - 分類管理：年級、班級、科目（含標籤色系）、考試類型、學年度／學期之完整新增、編輯與防誤刪（尚有考卷引用時拒絕刪除）。
  - 使用者管理：檢視所有師生、新增校內帳密帳號、設定／取消管理員權限、停用／啟用帳號（禁止管理員誤降權或停用自己）。
  - 活動紀錄：稽核登入、拒絕登入、上傳、編輯、刪除、下載等操作。
- **資料庫 RLS 權限範本**
  - 目前業務查詢尚未全面使用 `withRlsContext`，不能依賴此範本保證資料隔離；上線前須完成整合並測試非擁有者角色的存取。
  - 提供 `src/db/rls.sql` 與 `src/db/rls.ts`，於 `users`、`sessions`、`exams`、`favorites`、`downloads`、`activity_logs` 啟用 PostgreSQL Row-Level Security 原則。

---

## 整合說明

以第二個壓縮檔的介面、帳密登入、批次管理和 PDF 功能為基礎，並採用第一個版本的一鍵資料庫初始化流程及較完整的本機檔案忽略規則。兩版資料庫結構和 API 不相容，因此沒有直接混用其程式或種子資料；既有資料需另行遷移。

---

## 技術架構

- **前端框架**：Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4
- **後端與 API**：Next.js Route Handlers + Next.js Middleware + Zod 驗證
- **資料庫**：PostgreSQL + Drizzle ORM + Row-Level Security (RLS)
- **PDF 引擎**：`pdfjs-dist`（線上預覽與高解析列印渲染）、`pdf-lib`（頁數解析與示範試卷產生）
- **驗證與加密**：Google OAuth 2.0 / OIDC、`bcryptjs`、Node `crypto` HMAC-SHA256

---

## 安裝與啟動說明

### 1. 環境需求
- Node.js 20+
- PostgreSQL 15+

### 2. 安裝相依套件與設定環境變數

```bash
npm install
cp .env.example .env
```

請編輯 `.env`，至少設定 `DATABASE_URL`、`ALLOWED_SCHOOL_DOMAIN` 與隨機生成的 `SESSION_SECRET`（可使用 `openssl rand -base64 32`）。

### 3. 建立資料表、套用 RLS 與初始化示範資料

```bash
# 推送 Drizzle Schema 至 PostgreSQL
bash scripts/setup-db.sh

# 等同於 npx drizzle-kit push，接著執行 npx tsx src/db/seed.ts
```

> 初始化腳本會使用 `.env` 的 `DATABASE_URL`；種子程式會嘗試套用 RLS，若權限不足會顯示警告，請檢查輸出。

> 確保 PDF.js worker 位於 `public/pdf.worker.min.mjs`（若更新 `pdfjs-dist` 後可執行）：
> `cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdf.worker.min.mjs`

### 4. 啟動開發／正式伺服器

```bash
# 開發模式
npm run dev

# 正式建置與啟動
npm run build
npm run start
```

---

## 測試預覽入口與預設測試帳號（正式上線前必看！）

為了方便上線前測試瀏覽考古題，登入頁（`/login`）目前提供：

1. **右下角「快速預覽考古題」入口**：一鍵以非管理員測試帳號（`preview@school.edu.tw`）進入平台瀏覽、預覽、列印與下載示範考卷。
2. **帳號密碼登入測試帳號**（由 `seed.ts` 建立）：
   - 管理員（可進入 `/admin`）：`admin@school.edu.tw` / `Admin@1234`
   - 學生：`student@school.edu.tw` / `Student@1234`

### ⚠️ 正式上線前如何關閉或刪除測試入口

1. 在 `.env` 中設定：
   ```env
   ENABLE_PREVIEW_ENTRY="false"
   ```
   若學校全面使用 Google Workspace，也可將 `ENABLE_LOCAL_AUTH="false"` 關閉帳密登入。
2. 至 `/admin`「使用者管理」中停用或刪除 `preview@school.edu.tw`、`student@school.edu.tw` 等測試帳號，並修改管理員密碼或改用 Google 登入。
3. 如欲徹底刪除程式碼中的臨時入口：
   - 刪除 `src/app/api/auth/preview/route.ts`
   - 移除 `src/app/login/page.tsx` 最下方 `fixed bottom-4 right-4` 的「臨時測試預覽入口」區塊
   - 移除 `src/components/LoginForm.tsx` 中的 `測試用帳號密碼` 折疊區塊

---

## 設定學校 Google Workspace OAuth

1. 前往 [Google Cloud Console](https://console.cloud.google.com/) 建立專案。
2. 在 **OAuth 同意畫面** 中，建議將 **使用者類型** 設為 **內部（Internal）**（僅限貴校 Google Workspace 組織成員）。
3. 前往 **憑證 → 建立憑證 → OAuth 用戶端 ID（網頁應用程式）**。
4. 於 **已授權的重新導向 URI** 新增：
   - 本機測試：`http://localhost:3000/api/auth/google/callback`
   - 正式網域：`https://exams.your-school.edu.tw/api/auth/google/callback`
5. 將取得的 `用戶端編號` 與 `用戶端密鑰` 填入 `.env` 的 `GOOGLE_CLIENT_ID` 與 `GOOGLE_CLIENT_SECRET`，並設定 `ALLOWED_SCHOOL_DOMAIN="your-school.edu.tw"`。

---

## 正式環境部署教學

### 方式一：校內 Linux 主機 / VPS（Nginx + PM2 + PostgreSQL）

1. 安裝 Node.js 20、PostgreSQL、Nginx 與 PM2（`npm i -g pm2`）。
2. 設定 PostgreSQL 資料庫與 `.env`（`APP_URL="https://exams.your-school.edu.tw"`、`ENABLE_PREVIEW_ENTRY="false"`、強隨機 `SESSION_SECRET`）。
3. 執行建置並以 PM2 啟動：
   ```bash
   npm ci
   npx drizzle-kit push
   npx tsx src/db/seed.ts # 若不需要示範考卷，僅需手動執行 src/db/rls.sql 與建立基礎分類
   npm run build
   pm2 start npm --name campus-exams -- start
   pm2 save
   ```
4. 設定 Nginx 反向代理至 `http://127.0.0.1:3000`，啟用 HTTPS（Let's Encrypt Certbot），並務必保留 `client_max_body_size 100M;` 與 `proxy_set_header X-Forwarded-Proto $scheme;`。
5. 定期備份 PostgreSQL 資料庫與 `storage/pdfs/` 目錄。

### 方式二：雲端無伺服器部署（Vercel / Railway / Fly.io + 受管 PostgreSQL + Cloudflare R2 / AWS S3）

若部署於無持久化磁碟的無伺服器平台，請勿使用本機 `storage/pdfs/`：
1. 建立**私有**（禁止公開讀取）的 Cloudflare R2 或 AWS S3 Bucket。
2. 安裝 `@aws-sdk/client-s3`，並在 `src/lib/storage.ts` 的 `S3PlaceholderStorage` 中實作 `putObject`、`getObject`、`deleteObject`。
3. 於平台環境變數設定 `STORAGE_DRIVER=s3` 及對應 `S3_*` 憑證。
4. 搭配 Neon / Supabase / RDS PostgreSQL 作為關聯式資料庫，並執行 `src/db/rls.sql`。
