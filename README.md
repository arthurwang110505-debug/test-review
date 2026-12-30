# 校內考古題下載與列印平台（Campus Past Exam Archive）

專為單一學校師生打造的**私有**考古題預覽、下載與 A4 列印平台。未登入使用者無法進入任何內部頁面，也無法透過直接 URL 存取任何考古題 PDF 或答案卷。

> **不需資料庫**：考卷中繼資料、分類、收藏與下載紀錄存放在單一 JSON 檔案（`storage/data/store.json`），PDF 存放在私有目錄（`storage/pdfs/`）。部署不需要 PostgreSQL 或任何資料庫環境變數。

---

## 登入方式（唯一的登入方式）

平台**沒有密碼、沒有 Google 登入、也沒有帳號系統**。登入頁只要求輸入一個 Email，伺服器會核對它是否以 **`@st.fhjh.tp.edu.tw` 結尾**：

- 核對通過 → 在 HttpOnly Cookie 寫入「Email + 到期時間 + HMAC 簽章」，即可進入平台（30 天，`EMAIL_COOKIE_TTL_DAYS` 可調整）。
- 核對失敗（例如一般 Gmail、其他網域或格式不符）→ 回傳錯誤並拒絕進入。
- 收藏與下載紀錄以登入時輸入的 Email 區分（存於 JSON store 的 `email` 欄位）。
- 登出只需清除該 Cookie（選單「登出」）。

> 提醒：此機制只核對「信箱字尾網域」，不會驗證輸入者真的持有該信箱（依產品需求以網域核對代替完整身分驗證）。請避免在非授權場合分享連結與檔案。

允許的網域可在 `.env` 以 `ALLOWED_SCHOOL_DOMAIN` 調整，**預設且強烈建議保持 `st.fhjh.tp.edu.tw`**。

---

## 上傳方式（無後台，統一由網站製作者上傳）

平台**沒有管理後台**（沒有 `/admin`、使用者管理、統計、分類 CRUD 或活動紀錄頁面），考古題一律由**網站製作者**統一上傳：

1. **網站製作者**：在 `.env` 設定 `AUTHOR_EMAIL="你的信箱@st.fhjh.tp.edu.tw"`，再以該 Email 登入，前往未列入選單的 `/upload` 頁面（或選單右上角頭像選單中的「上傳考古題（作者專用）」）上傳題目卷與答案卷 PDF。
2. **一般使用者投稿**：選單、首頁與考卷詳情頁的「投稿考古題」會導向 **Google 表單**（`UPLOAD_FORM_URL` 環境變數，請改成實際表單連結）。製作者審核表單內容後，再自行下載並透過 `/upload` 上傳到題庫。
3. 分類（年級、班級、科目、考試類型、學年度）為唯讀資料，內建於 `src/lib/store.ts` 的預設資料；需要新增分類時請修改該檔的 `createDefaultStore()`，或直接編輯 `storage/data/store.json`。

`AUTHOR_EMAIL` 未設定時，任何人都無法經由網頁上傳（`/api/upload` 會回傳 403）。

---

## 核心功能一覽

- **Email 網域核對登入**：僅限 `@st.fhjh.tp.edu.tw` 結尾的 Email（後端強制核對，不只靠前端）。
- **首頁與多條件搜尋分類**：全文搜尋、年級快速選擇、常用科目分類、最新／熱門／最近更新考卷、個人收藏與下載紀錄入口。
- **PDF 線上預覽與受保護下載**：PDF.js 渲染（題目／答案切換、翻頁、縮放、全螢幕）；PDF 存放於 `public/` 之外的私有目錄，透過短效且綁定登入 Email 的 HMAC 簽章 Token 存取。
- **專用 A4 列印系統**：一鍵列印、A4 直式、黑白省墨模式、全部或指定頁數（例如 `1-2, 4`）。
- **個人收藏與下載紀錄**：以登入 Email 區分收藏與下載歷史。
- **檔案型資料層（無資料庫）**：所有資料存於 `store.json`（`src/lib/store.ts`），PDF 存於檔案系統；備份 `storage/` 目錄即可完整遷移。

---

## 技術架構

- **前端框架**：Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4
- **後端與 API**：Next.js Route Handlers + Next.js Proxy + Zod 驗證
- **資料儲存**：JSON 檔案（`storage/data/store.json`）+ 私有檔案目錄（`storage/pdfs/`），無資料庫
- **PDF 引擎**：`pdfjs-dist`（線上預覽與列印渲染）、`pdf-lib`（頁數解析與示範試卷產生）
- **驗證與加密**：Node `crypto` HMAC-SHA256（Email Cookie 簽章與短效檔案簽章）

---

## 安裝與啟動說明

### 1. 環境需求

- Node.js 20+
- （不需要 PostgreSQL 或任何資料庫）

### 2. 安裝相依套件與設定環境變數

```bash
npm install
cp .env.example .env
```

請編輯 `.env`，至少設定：

```env
ALLOWED_SCHOOL_DOMAIN="st.fhjh.tp.edu.tw"
AUTHOR_EMAIL="author@st.fhjh.tp.edu.tw"        # 網站製作者信箱（與 .env.example 佔位不同，請改成你自己的）
UPLOAD_FORM_URL="https://docs.google.com/forms/d/e/.../viewform"  # 你的 Google 投稿表單
SESSION_SECRET="強隨機字串"                      # openssl rand -base64 32
```

### 3. 初始化示範資料（可選）

```bash
npm run seed
# 等同於 bash scripts/init-data.sh：產生 storage/data/store.json 與 storage/pdfs/ 示範 PDF
```

不跑 seed 也能直接啟動：系統會使用內建預設分類與空白題庫，製作者再以 `/upload` 上傳考卷（上傳紀錄會寫入 `store.json`）。

確保 PDF.js worker 存在（若更新 `pdfjs-dist` 後可執行）：

```bash
cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdf.worker.min.mjs
```

### 4. 啟動開發／正式伺服器

```bash
npm run dev      # 開發模式
npm run build    # 正式建置
npm run start    # 正式啟動
```

---

## 正式環境部署教學

### 方式一：校內 Linux 主機 / VPS（Nginx + PM2）（推薦，資料可持久保存）

1. 安裝 Node.js 20、Nginx 與 PM2（`npm i -g pm2`）。
2. 設定 `.env`（`APP_URL="https://exams.your-school.edu.tw"`、`AUTHOR_EMAIL`、`UPLOAD_FORM_URL`、強隨機 `SESSION_SECRET`）。
3. 執行建置並以 PM2 啟動：

   ```bash
   npm ci
   npm run seed   # 可選：載入示範考卷
   npm run build
   pm2 start npm --name campus-exams -- start
   pm2 save
   ```

4. 設定 Nginx 反向代理至 `http://127.0.0.1:3000`，啟用 HTTPS（Let's Encrypt Certbot），並務必保留 `client_max_body_size 100M;` 與 `proxy_set_header X-Forwarded-Proto $scheme;`。
5. 定期備份 `storage/` 目錄（`data/store.json` + `pdfs/`），即完成完整備份與遷移。

### 方式二：雲端無伺服器部署（Vercel / Railway / Fly.io）

無需任何資料庫，建置與執行都不需要 `DATABASE_URL`：

0. **環境變數**（以 Vercel 為例：Project Settings → Environment Variables）：`AUTHOR_EMAIL`、`UPLOAD_FORM_URL`、`SESSION_SECRET`、`ALLOWED_SCHOOL_DOMAIN="st.fhjh.tp.edu.tw"`。
1. ⚠️ **暫存性質提醒**：serverless 檔案系統僅 `/tmp` 可寫，`store.json` 與上傳的 PDF 會存放在 `/tmp`，**重新部署或實例回收後資料會重置**（回到內建分類與空白題庫）。此模式僅適合示範或短期測試；正式長期使用請改用方式一（VPS），或之後自行串接物件儲存（Vercel Blob / S3 / R2）保存 PDF 與 JSON 資料。
2. 若部署於無持久化磁碟的無伺服器平台且需長期保存檔案，請勿使用本機 `storage/pdfs/`：
   - 建立**私有**（禁止公開讀取）的 Cloudflare R2 或 AWS S3 Bucket。
   - 安裝 `@aws-sdk/client-s3`，並在 `src/lib/storage.ts` 的 `S3PlaceholderStorage` 中實作 `putObject`、`getObject`、`deleteObject`。
   - 於平台環境變數設定 `STORAGE_DRIVER=s3` 及對應 `S3_*` 憑證。
