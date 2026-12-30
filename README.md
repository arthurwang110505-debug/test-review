# 校內考古題下載與列印平台（Campus Past Exam Archive）

專為單一學校師生打造的**私有**考古題預覽、下載與 A4 列印平台。未登入使用者無法進入任何內部頁面，也無法透過直接 URL 存取任何考古題 PDF 或答案卷。

---

## 登入方式（唯一的登入方式）

平台**沒有密碼、沒有 Google 登入、也沒有資料庫帳號**。登入頁只要求輸入一個 Email，伺服器會核對它是否以 **`@st.fhjh.tp.edu.tw` 結尾**：

- 核對通過 → 在 HttpOnly Cookie 寫入「Email + 到期時間 + HMAC 簽章」，即可進入平台（30 天，`EMAIL_COOKIE_TTL_DAYS` 可調整）。
- 核對失敗（例如一般 Gmail、其他網域或格式不符）→ 回傳錯誤並拒絕進入。
- 收藏與下載紀錄以登入時輸入的 Email 區分（資料表以 `email` 欄位記錄，不再有使用者帳號表）。
- 登出只需清除該 Cookie（選單「登出」）。

> 提醒：此機制只核對「信箱字尾網域」，不會驗證輸入者真的持有該信箱（依產品需求以網域核對代替完整身分驗證）。請避免在非授權場合分享連結與檔案。

允許的網域可在 `.env` 以 `ALLOWED_SCHOOL_DOMAIN` 調整，**預設且強烈建議保持 `st.fhjh.tp.edu.tw`**。

---

## 上傳方式（無後台，統一由網站製作者上傳）

平台**沒有管理後台**（沒有 `/admin`、使用者管理、統計、分類 CRUD 或活動紀錄頁面），考古題一律由**網站製作者**統一上傳：

1. **網站製作者**：在 `.env` 設定 `AUTHOR_EMAIL="你的信箱@st.fhjh.tp.edu.tw"`，再以該 Email 登入，前往未列入選單的 `/upload` 頁面（或選單右上角頭像選單中的「上傳考古題（作者專用）」）上傳題目卷與答案卷 PDF。
2. **一般使用者投稿**：選單、首頁與考卷詳情頁的「投稿考古題」會導向 **Google 表單**（`UPLOAD_FORM_URL` 環境變數，請改成實際表單連結）。製作者審核表單內容後，再自行下載並透過 `/upload` 上傳到題庫。
3. 分類（年級、班級、科目、考試類型、學年度）為唯讀資料，由 `seed` 維護；需要新增分類時請修改 `src/db/seed.ts` 後重新執行初始化，或直接以 SQL 維護資料庫。

`AUTHOR_EMAIL` 未設定時，任何人都無法經由網頁上傳（`/api/upload` 會回傳 403）。

---

## 核心功能一覽

- **Email 網域核對登入**：僅限 `@st.fhjh.tp.edu.tw` 結尾的 Email（後端強制核對，不只靠前端）。
- **首頁與多條件搜尋分類**：全文搜尋、年級快速選擇、常用科目分類、最新／熱門／最近更新考卷、個人收藏與下載紀錄入口。
- **PDF 線上預覽與受保護下載**：PDF.js 渲染（題目／答案切換、翻頁、縮放、全螢幕）；PDF 存放於 `public/` 之外的私有目錄，透過短效且綁定登入 Email 的 HMAC 簽章 Token 存取。
- **專用 A4 列印系統**：一鍵列印、A4 直式、黑白省墨模式、全部或指定頁數（例如 `1-2, 4`）。
- **個人收藏與下載紀錄**：以登入 Email 區分收藏與下載歷史。
- **資料庫 RLS 範本**：`src/db/rls.sql` / `src/db/rls.ts`（以 `app.current_email` 為 claim）；業務查詢尚未全面使用 `withRlsContext`，未完成整合與測試前不要假設資料隔離已由 RLS 生效。

---

## 技術架構

- **前端框架**：Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4
- **後端與 API**：Next.js Route Handlers + Next.js Middleware + Zod 驗證
- **資料庫**：PostgreSQL + Drizzle ORM
- **PDF 引擎**：`pdfjs-dist`（線上預覽與列印渲染）、`pdf-lib`（頁數解析與示範試卷產生）
- **驗證與加密**：Node `crypto` HMAC-SHA256（Email Cookie 簽章與短效檔案簽章）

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

請編輯 `.env`，至少設定：

```env
DATABASE_URL="postgresql://..."
ALLOWED_SCHOOL_DOMAIN="st.fhjh.tp.edu.tw"
AUTHOR_EMAIL="author@st.fhjh.tp.edu.tw"        # 網站製作者信箱（與 .env.example 佔位不同，請改成你自己的）
UPLOAD_FORM_URL="https://docs.google.com/forms/d/e/.../viewform"  # 你的 Google 投稿表單
SESSION_SECRET="強隨機字串"                      # openssl rand -base64 32
```

### 3. 建立資料表與初始化示範資料

```bash
bash scripts/setup-db.sh
# 等同於 npx drizzle-kit push，接著執行 npx tsx src/db/seed.ts
```

確保 PDF.js worker 存在（若更新 `pdfjs-dist` 後可執行）：

```bash
cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdf.worker.min.mjs
```

> 升級提醒：舊版的 `users` / `sessions` 資料表已不再使用（可自行 DROP）；`favorites` / `downloads` 改以 `email` 欄位區分使用者、`exams.uploader_id` 改為 `uploader_email`，請重新執行 `npx drizzle-kit push` 套用新結構，舊收藏 / 下載紀錄需另行遷移。

### 4. 啟動開發／正式伺服器

```bash
npm run dev      # 開發模式
npm run build    # 正式建置
npm run start    # 正式啟動
```

---

## 正式環境部署教學

### 方式一：校內 Linux 主機 / VPS（Nginx + PM2 + PostgreSQL）

1. 安裝 Node.js 20、PostgreSQL、Nginx 與 PM2（`npm i -g pm2`）。
2. 設定 PostgreSQL 資料庫與 `.env`（`APP_URL="https://exams.your-school.edu.tw"`、`AUTHOR_EMAIL`、`UPLOAD_FORM_URL`、強隨機 `SESSION_SECRET`）。
3. 執行建置並以 PM2 啟動：

   ```bash
   npm ci
   npx drizzle-kit push
   npm run build
   pm2 start npm --name campus-exams -- start
   pm2 save
   ```

4. 設定 Nginx 反向代理至 `http://127.0.0.1:3000`，啟用 HTTPS（Let's Encrypt Certbot），並務必保留 `client_max_body_size 100M;` 與 `proxy_set_header X-Forwarded-Proto $scheme;`。
5. 定期備份 PostgreSQL 資料庫與 `storage/pdfs/` 目錄。

### 方式二：雲端無伺服器部署（Vercel / Railway / Fly.io + 受管 PostgreSQL + Cloudflare R2 / AWS S3）

若部署於無持久化磁碟的無伺服器平台，請注意：

0. **環境變數需設定在部署平台（以 Vercel 為例：Project Settings → Environment Variables）**：`DATABASE_URL`、`AUTHOR_EMAIL`、`UPLOAD_FORM_URL`、`SESSION_SECRET`、`ALLOWED_SCHOOL_DOMAIN="st.fhjh.tp.edu.tw"`。建置階段（`next build`）不需要 `DATABASE_URL` 即可完成，但執行期查詢需要；未設定時頁面會顯示明確的 `DATABASE_URL is required` 錯誤。`STORAGE_DRIVER=local` 在 Vercel 上會自動改寫至 `/tmp/campus-exam-pdfs`（暫存，實例回收後檔案會消失），僅適合示範，正式使用請依下方實作 S3/R2。

若部署於無持久化磁碟的無伺服器平台，請勿使用本機 `storage/pdfs/`：

1. 建立**私有**（禁止公開讀取）的 Cloudflare R2 或 AWS S3 Bucket。
2. 安裝 `@aws-sdk/client-s3`，並在 `src/lib/storage.ts` 的 `S3PlaceholderStorage` 中實作 `putObject`、`getObject`、`deleteObject`。
3. 於平台環境變數設定 `STORAGE_DRIVER=s3` 及對應 `S3_*` 憑證。
4. 搭配 Neon / Supabase / RDS PostgreSQL 作為關聯式資料庫，並執行 `src/db/rls.sql`。
