-- PostgreSQL Row-Level Security (RLS) Policies（Email 登入版）
-- 校內考古題下載與列印平台 — 資料庫層級存取權限保護
--
-- 使用方式：
-- 1. 透過 `src/db/rls.ts` 的 `withRlsContext` 在交易內設定：
--      SELECT set_config('app.current_email', '<email>', true);
-- 2. 正式環境建議建立非 superuser 之資料庫角色 (例如 `exam_app`)，
--    避免 superuser 預設繞過 RLS。本腳本亦提供可重複執行的 `exam_app` 角色授權範本。
--
-- 注意：目前業務查詢尚未全面使用 `withRlsContext`，本範本僅供正式環境整合時參考，
-- 勿在未完成整合與測試前假設資料隔離已生效。

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'exam_app') THEN
    CREATE ROLE exam_app NOLOGIN NOBYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO exam_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO exam_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO exam_app;

-- Helper function reading transaction-local session claim
CREATE OR REPLACE FUNCTION app_current_email() RETURNS text AS $$
  SELECT NULLIF(current_setting('app.current_email', true), '');
$$ LANGUAGE sql STABLE;

-- Enable RLS on core protected tables
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies so script is idempotent
DROP POLICY IF EXISTS exams_select_visible ON exams;
DROP POLICY IF EXISTS exams_write_authenticated ON exams;
DROP POLICY IF EXISTS favorites_self_all ON favorites;
DROP POLICY IF EXISTS downloads_self_or_authenticated_select ON downloads;
DROP POLICY IF EXISTS downloads_self_insert ON downloads;
DROP POLICY IF EXISTS activity_logs_authenticated_insert ON activity_logs;

-- exams: 已登入（有 Email claim）使用者僅能查看已公開考卷；寫入由應用層限制為網站製作者
CREATE POLICY exams_select_visible ON exams
  FOR SELECT TO exam_app
  USING (
    app_current_email() IS NOT NULL
    AND is_visible = true
  );

CREATE POLICY exams_write_authenticated ON exams
  FOR INSERT TO exam_app
  WITH CHECK (app_current_email() IS NOT NULL);

-- favorites: 使用者僅能管理自己 Email 的收藏
CREATE POLICY favorites_self_all ON favorites
  FOR ALL TO exam_app
  USING (email = app_current_email())
  WITH CHECK (email = app_current_email());

-- downloads: 使用者僅能查看與新增自己 Email 的下載紀錄
CREATE POLICY downloads_self_or_authenticated_select ON downloads
  FOR SELECT TO exam_app
  USING (email = app_current_email());

CREATE POLICY downloads_self_insert ON downloads
  FOR INSERT TO exam_app
  WITH CHECK (email = app_current_email());

-- activity_logs: 已登入使用者可寫入操作紀錄（email 與 claim 一致或為 null 的遭拒絕紀錄）
CREATE POLICY activity_logs_authenticated_insert ON activity_logs
  FOR INSERT TO exam_app
  WITH CHECK (
    email IS NULL OR email = app_current_email()
  );
