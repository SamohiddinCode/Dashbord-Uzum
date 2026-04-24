import crypto from "crypto";
import { db } from "@workspace/db";
import { loginCodesTable } from "@workspace/db/schema";
import { and, eq, isNotNull, lt, sql } from "drizzle-orm";

export interface PendingLogin {
  code: string;
  firstName: string;
  lastName: string;
  phone: string;
  createdAt: number;
  telegramId?: number;
}

const TTL_MS = 60 * 60 * 1000; // 1 hour

function rowToPending(r: typeof loginCodesTable.$inferSelect): PendingLogin {
  return {
    code: r.code,
    firstName: r.firstName,
    lastName: r.lastName,
    phone: r.phone,
    createdAt: r.createdAt.getTime(),
    telegramId: r.telegramId == null ? undefined : Number(r.telegramId),
  };
}

async function gc() {
  const cutoff = new Date(Date.now() - TTL_MS);
  await db.delete(loginCodesTable).where(lt(loginCodesTable.createdAt, cutoff));
}

export async function createCode(form: { firstName: string; lastName: string; phone: string }): Promise<PendingLogin> {
  await gc();
  const code = crypto.randomBytes(8).toString("hex");
  const [row] = await db
    .insert(loginCodesTable)
    .values({
      code,
      firstName: form.firstName,
      lastName: form.lastName,
      phone: form.phone,
    })
    .returning();
  return rowToPending(row!);
}

export async function getCode(code: string): Promise<PendingLogin | null> {
  const cutoff = new Date(Date.now() - TTL_MS);
  const rows = await db
    .select()
    .from(loginCodesTable)
    .where(and(eq(loginCodesTable.code, code), sql`${loginCodesTable.createdAt} >= ${cutoff}`))
    .limit(1);
  return rows[0] ? rowToPending(rows[0]) : null;
}

export async function markLinked(code: string, telegramId: number): Promise<PendingLogin | null> {
  const [row] = await db
    .update(loginCodesTable)
    .set({ telegramId })
    .where(eq(loginCodesTable.code, code))
    .returning();
  return row ? rowToPending(row) : null;
}

export async function consumeCode(code: string): Promise<PendingLogin | null> {
  const [row] = await db
    .delete(loginCodesTable)
    .where(and(eq(loginCodesTable.code, code), isNotNull(loginCodesTable.telegramId)))
    .returning();
  return row ? rowToPending(row) : null;
}
