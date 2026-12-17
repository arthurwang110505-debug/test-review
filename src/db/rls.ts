import { sql } from "drizzle-orm";
import { db } from "./index";

export type RlsPrincipal = {
  id: string;
  role: "student" | "admin";
};

/**
 * Executes a Drizzle transaction under transaction-local PostgreSQL RLS claims.
 * When `ENFORCE_DB_RLS=true` (or when connecting via the non-superuser `exam_app` role),
 * PostgreSQL evaluates row-level policies using `app.current_user_id` and `app.current_user_role`.
 */
export async function withRlsContext<T>(
  principal: RlsPrincipal,
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.current_user_id', ${principal.id}, true),
                 set_config('app.current_user_role', ${principal.role}, true)`
    );
    if (process.env.ENFORCE_DB_RLS === "true") {
      await tx.execute(sql`SET LOCAL ROLE exam_app`);
    }
    return fn(tx);
  });
}
