"use server";

import { eq } from "drizzle-orm";
import { requireAccess } from "@/lib/auth";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { persistDataUrlImage } from "@/lib/media-storage";
import { revalidateStorefrontProducts } from "@/lib/revalidate-storefront";
import type { ProductCategory } from "@/lib/types";

export async function createCategory(category: ProductCategory) {
  await requireAccess("products");
  const image = category.image ? await persistDataUrlImage(category.image) : null;
  await db.insert(schema.categories).values({
    slug: category.slug,
    name: category.name,
    mainCategory: category.mainCategory,
    description: category.description ?? null,
    image,
    active: category.active,
    internalNotes: category.internalNotes ?? null,
  });
  await revalidateStorefrontProducts();
}

export async function patchCategory(slug: string, patch: Partial<ProductCategory>) {
  await requireAccess("products");
  const values: Record<string, unknown> = {};
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.mainCategory !== undefined) values.mainCategory = patch.mainCategory;
  if (patch.description !== undefined) values.description = patch.description;
  if (patch.image !== undefined) values.image = patch.image ? await persistDataUrlImage(patch.image) : null;
  if (patch.active !== undefined) values.active = patch.active;
  if (patch.internalNotes !== undefined) values.internalNotes = patch.internalNotes;

  if (Object.keys(values).length > 0) {
    await db.update(schema.categories).set(values).where(eq(schema.categories.slug, slug));
    await revalidateStorefrontProducts();
  }
}

export async function removeCategory(slug: string) {
  await requireAccess("products");
  await db.delete(schema.categories).where(eq(schema.categories.slug, slug));
  await revalidateStorefrontProducts();
}
