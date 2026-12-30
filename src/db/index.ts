import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

// Pool 本身在建立時不會連線，因此可在 import 時安全建立；
// 真正缺少 DATABASE_URL 的錯誤延遲到第一次查詢時才拋出。
// 這樣 `next build`（例如 Vercel 建置階段尚未注入執行期環境變數時）
// 不會因為 import 此模組而失敗，頁面收集階段得以完成。
export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

type DbInstance = ReturnType<typeof drizzle<typeof schema>>;

let cachedDb: DbInstance | null = null;

function getDb(): DbInstance {
  if (cachedDb) return cachedDb;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is required. 請在本機 .env 或部署平台的環境變數（如 Vercel Project Settings > Environment Variables）設定 DATABASE_URL 後再執行。"
    );
  }
  cachedDb = drizzle(pool, { schema });
  return cachedDb;
}

/**
 * 延遲初始化的 Drizzle 實例代理：
 * - 建置階段只 import 不查詢 → 不會因缺少 DATABASE_URL 而失敗。
 * - 執行期第一次查詢時才建立連線池實例；若未設定環境變數會拋出明確錯誤。
 */
export const db: DbInstance = new Proxy({} as DbInstance, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real as object, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
