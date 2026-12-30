import { sql } from "drizzle-orm";
import { db } from "./index";

export type RlsPrincipal = {
  email: string;
};

/**
 * Executes a Drizzle transaction under transaction-local PostgreSQL RLS claims.
 * When `ENFORCE_DB_RLS=true` (or when connecting via the non-superuser `exam_app` role),
 * PostgreSQL evaluates row-level policies using `app.current_email`.
 * 注意：目前業務查詢尚未全面使用 `withRlsContext`，不能單靠 RLS 保障資料隔離；
 * 正式環境若啟用 RLS，須同步改寫各查詢使用交易上下文並測試。
 */
export async function withRlsContext<T>(
  principal: RlsPrincipal,
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.current_email', ${principal.email}, true)`
    );
    if (process.env.ENFORCE_DB_RLS === "true") {
      await tx.execute(sql`SET LOCAL ROLE exam_app`);
    }
    return fn(tx);
  });
}
