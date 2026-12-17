-- PostgreSQL Row-Level Security (RLS) Policies
-- 校內考古題下載與列印平台 — 資料庫層級存取權限保護
--
-- 使用方式：
-- 1. 透過 `src/db/rls.ts` 的 `withRlsContext` 在交易內設定：
--      SELECT set_config('app.current_user_id', '<uuid>', true);
--      SELECT set_config('app.current_user_role', 'student|admin', true);
-- 2. 正式環境建議建立非 superuser 之資料庫角色 (例如 `exam_app`)，
--    避免 superuser 預設繞過 RLS。本腳本亦提供可重複執行的 `exam_app` 角色授權範本。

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

-- Helper functions reading transaction-local session claims
CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS uuid AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid;
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_is_admin() RETURNS boolean AS $$
  SELECT COALESCE(current_setting('app.current_user_role', true), '') = 'admin';
$$ LANGUAGE sql STABLE;

-- Enable RLS on core protected tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies so script is idempotent
DROP POLICY IF EXISTS users_select_self_or_admin ON users;
DROP POLICY IF EXISTS users_update_admin_only ON users;
DROP POLICY IF EXISTS users_insert_admin_only ON users;

DROP POLICY IF EXISTS sessions_self_only ON sessions;

DROP POLICY IF EXISTS exams_select_visible_or_admin ON exams;
DROP POLICY IF EXISTS exams_write_admin_only ON exams;

DROP POLICY IF EXISTS favorites_self_all ON favorites;
DROP POLICY IF EXISTS downloads_self_or_admin_select ON downloads;
DROP POLICY IF EXISTS downloads_self_insert ON downloads;

DROP POLICY IF EXISTS activity_logs_admin_select ON activity_logs;
DROP POLICY IF EXISTS activity_logs_authenticated_insert ON activity_logs;

-- users: 使用者僅能讀取自己資料，管理員可讀寫全部使用者，禁止一般使用者竄改 role
CREATE POLICY users_select_self_or_admin ON users
  FOR SELECT TO exam_app
  USING (id = app_current_user_id() OR app_is_admin());

CREATE POLICY users_update_admin_only ON users
  FOR UPDATE TO exam_app
  USING (app_is_admin())
  WITH CHECK (app_is_admin());

CREATE POLICY users_insert_admin_only ON users
  FOR INSERT TO exam_app
  WITH CHECK (app_is_admin());

-- sessions: 僅能存取自己的 Session
CREATE POLICY sessions_self_only ON sessions
  FOR ALL TO exam_app
  USING (user_id = app_current_user_id() OR app_is_admin())
  WITH CHECK (user_id = app_current_user_id() OR app_is_admin());

-- exams: 一般登入使用者僅能查看已公開 (is_visible = true) 考卷；管理員可讀寫全部
CREATE POLICY exams_select_visible_or_admin ON exams
  FOR SELECT TO exam_app
  USING (
    app_current_user_id() IS NOT NULL
    AND (is_visible = true OR app_is_admin())
  );

CREATE POLICY exams_write_admin_only ON exams
  FOR ALL TO exam_app
  USING (app_is_admin())
  WITH CHECK (app_is_admin());

-- favorites: 使用者僅能管理自己的收藏
CREATE POLICY favorites_self_all ON favorites
  FOR ALL TO exam_app
  USING (user_id = app_current_user_id())
  WITH CHECK (user_id = app_current_user_id());

-- downloads: 使用者僅能查看與新增自己的下載紀錄；管理員可查看全部統計
CREATE POLICY downloads_self_or_admin_select ON downloads
  FOR SELECT TO exam_app
  USING (user_id = app_current_user_id() OR app_is_admin());

CREATE POLICY downloads_self_insert ON downloads
  FOR INSERT TO exam_app
  WITH CHECK (user_id = app_current_user_id());

-- activity_logs: 僅管理員可檢視稽核紀錄，已登入使用者可寫入自身操作紀錄
CREATE POLICY activity_logs_admin_select ON activity_logs
  FOR SELECT TO exam_app
  USING (app_is_admin());

CREATE POLICY activity_logs_authenticated_insert ON activity_logs
  FOR INSERT TO exam_app
  WITH CHECK (
    app_current_user_id() IS NOT NULL
    AND (user_id = app_current_user_id() OR app_is_admin())
  );
