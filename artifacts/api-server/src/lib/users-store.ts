import { db } from "@workspace/db";
import { appUsersTable } from "@workspace/db/schema";
import { eq, sql } from "drizzle-orm";

export type UserStatus = "pending" | "active" | "blocked";

export interface AppUser {
  id: number;
  firstName: string;
  lastName: string;
  username: string;
  phone: string;
  photoUrl: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

function rowToUser(r: typeof appUsersTable.$inferSelect): AppUser {
  return {
    id: Number(r.id),
    firstName: r.firstName,
    lastName: r.lastName,
    username: r.username,
    phone: r.phone,
    photoUrl: r.photoUrl,
    status: r.status as UserStatus,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function loadUsers(): Promise<AppUser[]> {
  const rows = await db.select().from(appUsersTable);
  return rows.map(rowToUser);
}

export async function getUser(id: number): Promise<AppUser | null> {
  const rows = await db.select().from(appUsersTable).where(eq(appUsersTable.id, id)).limit(1);
  return rows[0] ? rowToUser(rows[0]) : null;
}

export async function upsertUser(
  partial: Omit<AppUser, "createdAt" | "updatedAt" | "status"> & {
    status?: UserStatus;
  },
): Promise<{ user: AppUser; created: boolean }> {
  const existing = await getUser(partial.id);
  if (!existing) {
    const [row] = await db
      .insert(appUsersTable)
      .values({
        id: partial.id,
        firstName: partial.firstName,
        lastName: partial.lastName,
        username: partial.username,
        phone: partial.phone,
        photoUrl: partial.photoUrl,
        status: partial.status ?? "pending",
      })
      .returning();
    return { user: rowToUser(row!), created: true };
  }
  const [row] = await db
    .update(appUsersTable)
    .set({
      firstName: partial.firstName || existing.firstName,
      lastName: partial.lastName || existing.lastName,
      username: partial.username || existing.username,
      phone: partial.phone || existing.phone,
      photoUrl: partial.photoUrl || existing.photoUrl,
      updatedAt: sql`now()`,
    })
    .where(eq(appUsersTable.id, partial.id))
    .returning();
  return { user: rowToUser(row!), created: false };
}

export async function setStatus(id: number, status: UserStatus): Promise<AppUser | null> {
  const [row] = await db
    .update(appUsersTable)
    .set({ status, updatedAt: sql`now()` })
    .where(eq(appUsersTable.id, id))
    .returning();
  return row ? rowToUser(row) : null;
}
