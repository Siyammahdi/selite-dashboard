"use server";

import { eq } from "drizzle-orm";
import { requireAccess } from "@/lib/auth";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import type { Purchase } from "@/lib/types";

export async function createPurchase(purchase: Purchase) {
  await requireAccess("purchases");
  await db.insert(schema.purchases).values({
    id: purchase.id,
    productId: purchase.productId,
    product: purchase.product,
    category: purchase.category,
    quantity: purchase.quantity,
    purchasePrice: purchase.purchasePrice,
    vendor: purchase.vendor,
    date: purchase.date,
    kind: purchase.kind,
    details: purchase.details ?? null,
    notes: purchase.notes ?? null,
    documentName: purchase.documentName ?? null,
  });
}

export async function patchPurchase(id: string, patch: Partial<Purchase>) {
  await requireAccess("purchases");
  const values: Record<string, unknown> = { ...patch };
  delete values.id;
  if (Object.keys(values).length > 0) {
    await db.update(schema.purchases).set(values).where(eq(schema.purchases.id, id));
  }
}

export async function removePurchase(id: string) {
  await requireAccess("purchases");
  await db.delete(schema.purchases).where(eq(schema.purchases.id, id));
}
