"use server";

import { eq, sql } from "drizzle-orm";
import { requireAccess } from "@/lib/auth";
import { db, nextSequence } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import type { Expense, Investment } from "@/lib/types";

function pad(n: number) {
  return String(n).padStart(4, "0");
}

export async function createExpense(expense: Expense) {
  await requireAccess("finance");
  const n = await nextSequence("expense_id_seq");
  const id = `EXP-${pad(n)}`;
  await db.insert(schema.expenses).values({
    id,
    name: expense.name,
    category: expense.category,
    amount: expense.amount,
    date: expense.date,
    details: expense.details ?? null,
    notes: expense.notes ?? null,
    documentName: expense.documentName ?? null,
  });
  return id;
}

export async function patchExpense(id: string, patch: Partial<Expense>) {
  await requireAccess("finance");
  const values: Record<string, unknown> = { ...patch };
  delete values.id;
  if (Object.keys(values).length > 0) {
    await db.update(schema.expenses).set(values).where(eq(schema.expenses.id, id));
  }
}

export async function removeExpense(id: string) {
  await requireAccess("finance");
  await db.delete(schema.expenses).where(eq(schema.expenses.id, id));
}

export async function createExpenseCategory(name: string) {
  await requireAccess("finance");
  await db.insert(schema.expenseCategories).values({ name }).onDuplicateKeyUpdate({ set: { name: sql`name` } });
}

export async function createInvestment(investment: Investment) {
  await requireAccess("finance");
  const n = await nextSequence("investment_id_seq");
  const id = `INV-${pad(n)}`;
  await db.insert(schema.investments).values({
    id,
    name: investment.name,
    category: investment.category,
    amount: investment.amount,
    date: investment.date,
    details: investment.details ?? null,
    notes: investment.notes ?? null,
  });
  return id;
}

export async function patchInvestment(id: string, patch: Partial<Investment>) {
  await requireAccess("finance");
  const values: Record<string, unknown> = { ...patch };
  delete values.id;
  if (Object.keys(values).length > 0) {
    await db.update(schema.investments).set(values).where(eq(schema.investments.id, id));
  }
}

export async function removeInvestment(id: string) {
  await requireAccess("finance");
  await db.delete(schema.investments).where(eq(schema.investments.id, id));
}

export async function createInvestCategory(name: string) {
  await requireAccess("finance");
  await db.insert(schema.investCategories).values({ name }).onDuplicateKeyUpdate({ set: { name: sql`name` } });
}
