import "server-only";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  mysqlPool?: mysql.Pool;
};

export const pool =
  globalForDb.mysqlPool ??
  mysql.createPool({
    uri: process.env.DATABASE_URL!,
    connectionLimit: 10,
    waitForConnections: true,
    enableKeepAlive: true,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.mysqlPool = pool;
}

export const db = drizzle(pool, { schema, mode: "default" });

/** Atomically increments and returns the next value for a named display-ID counter. */
export async function nextSequence(name: string): Promise<number> {
  await db.execute(
    sql`INSERT INTO id_sequences (name, next_val) VALUES (${name}, 0) ON DUPLICATE KEY UPDATE name = name`,
  );
  const [res] = await db.execute(
    sql`UPDATE id_sequences SET next_val = LAST_INSERT_ID(next_val + 1) WHERE name = ${name}`,
  );
  return Number((res as unknown as { insertId: number }).insertId);
}
