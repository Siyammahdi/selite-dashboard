"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { requireAccess } from "@/lib/auth";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { persistDataUrlImage } from "@/lib/media-storage";
import { revalidateStorefrontProducts } from "@/lib/revalidate-storefront";
import { SHARED_VARIANT_FIELDS, type AdminProduct } from "@/lib/types";

/** The full display name is always derived from the shared base name plus this one variant's
 * own label — never stored or edited as an independent value, so it can't drift out of sync. */
function displayName(baseName: string, variantLabel: string | undefined) {
  return variantLabel ? `${baseName} - ${variantLabel}` : baseName;
}

function computeReviewStats(reviews: AdminProduct["reviews"], fallbackRating: number) {
  const valid = (reviews ?? []).filter((r) => r.name.trim().length > 0);
  if (valid.length === 0) return { reviewCount: 0, rating: fallbackRating };
  const avg = valid.reduce((sum, r) => sum + r.rating, 0) / valid.length;
  return { reviewCount: valid.length, rating: Math.round(avg * 10) / 10 };
}

function toRow(p: AdminProduct) {
  const baseName = p.baseName || p.name;
  const stats = computeReviewStats(p.reviews, p.rating);
  return {
    slug: p.slug,
    name: displayName(baseName, p.variantLabel),
    baseName,
    variantLabel: p.variantLabel || null,
    colorHex: p.colorHex || null,
    variantGroup: p.variantGroup || p.slug,
    category: p.category,
    sellingPrice: p.sellingPrice,
    purchasePrice: p.purchasePrice,
    oldPrice: null,
    images: p.images ?? (p.image ? [p.image] : []),
    description: p.description ? p.description.split("\n").filter(Boolean) : [],
    code: p.code,
    rating: stats.rating,
    reviewCount: stats.reviewCount,
    stock: p.stock,
    lowStockThreshold: p.lowStockThreshold ?? null,
    unitsSold: p.unitsSold,
    active: p.active,
    shortDescription: p.shortDescription || null,
    metaDescription: p.metaDescription ?? null,
    internalNotes: p.internalNotes ?? null,
    returnPolicy: p.returnPolicy ?? null,
    reviews: p.reviews ?? null,
  };
}

async function normalizeProductMedia(p: AdminProduct): Promise<AdminProduct> {
  const rawImages = p.images ?? (p.image ? [p.image] : []);
  const images = await Promise.all(rawImages.map((src) => persistDataUrlImage(src)));
  const reviews = p.reviews
    ? await Promise.all(
        p.reviews.map(async (r) => ({
          ...r,
          image: r.image ? await persistDataUrlImage(r.image) : r.image,
        })),
      )
    : p.reviews;
  return {
    ...p,
    image: images[0] ?? p.image,
    images,
    reviews,
  };
}

export async function createProduct(product: AdminProduct) {
  await requireAccess("products");
  const normalized = await normalizeProductMedia(product);
  const [res] = await db.insert(schema.products).values(toRow(normalized));
  await revalidateStorefrontProducts();
  return Number(res.insertId);
}

/** Fields every color variant of the same product shares (price, category, description, …).
 * Patching one of these on any variant row propagates to its siblings server-side — the fix for
 * "editing one card's price only changed that one color" — so the group can never drift apart
 * regardless of which variant card happens to be open when the edit is made. */
export async function patchProduct(id: number, patch: Partial<AdminProduct>) {
  await requireAccess("products");
  const values: Record<string, unknown> = {};
  if (patch.baseName !== undefined) values.baseName = patch.baseName;
  if (patch.category !== undefined) values.category = patch.category;
  if (patch.sellingPrice !== undefined) values.sellingPrice = patch.sellingPrice;
  if (patch.purchasePrice !== undefined) values.purchasePrice = patch.purchasePrice;
  if (patch.images !== undefined) {
    values.images = await Promise.all(patch.images.map((src) => persistDataUrlImage(src)));
  }
  if (patch.image !== undefined && patch.images === undefined) {
    values.images = [await persistDataUrlImage(patch.image)];
  }
  if (patch.description !== undefined) values.description = patch.description.split("\n").filter(Boolean);
  if (patch.code !== undefined) values.code = patch.code;
  if (patch.variantLabel !== undefined) values.variantLabel = patch.variantLabel || null;
  if (patch.colorHex !== undefined) values.colorHex = patch.colorHex || null;
  // Needed so that adding a color variant to a product that didn't have one yet actually joins
  // the existing row into the new group — otherwise the new variant gets the group id but this
  // row silently keeps its old one, and they never match up as "the same product".
  if (patch.variantGroup !== undefined) values.variantGroup = patch.variantGroup || null;
  if (patch.rating !== undefined) values.rating = patch.rating;
  if (patch.stock !== undefined) values.stock = patch.stock;
  if (patch.lowStockThreshold !== undefined) values.lowStockThreshold = patch.lowStockThreshold;
  if (patch.unitsSold !== undefined) values.unitsSold = patch.unitsSold;
  if (patch.active !== undefined) values.active = patch.active;
  if (patch.shortDescription !== undefined) values.shortDescription = patch.shortDescription || null;
  if (patch.metaDescription !== undefined) values.metaDescription = patch.metaDescription;
  if (patch.internalNotes !== undefined) values.internalNotes = patch.internalNotes;
  if (patch.returnPolicy !== undefined) values.returnPolicy = patch.returnPolicy;
  if (patch.reviews !== undefined) {
    const normalizedReviews = await Promise.all(
      patch.reviews.map(async (r) => ({
        ...r,
        image: r.image ? await persistDataUrlImage(r.image) : r.image,
      })),
    );
    values.reviews = normalizedReviews;
    const valid = normalizedReviews.filter((r) => r.name.trim().length > 0);
    values.reviewCount = valid.length;
    if (valid.length > 0) {
      values.rating = Math.round((valid.reduce((sum, r) => sum + r.rating, 0) / valid.length) * 10) / 10;
    }
  }

  // The display name depends on baseName + this row's own variantLabel, so it's recomputed
  // whenever either one changes rather than ever being written independently.
  if (patch.baseName !== undefined || patch.variantLabel !== undefined) {
    const [current] = await db.select().from(schema.products).where(eq(schema.products.id, id));
    if (current) {
      const nextBaseName = patch.baseName ?? current.baseName;
      const nextLabel = patch.variantLabel !== undefined ? patch.variantLabel || null : current.variantLabel;
      values.name = displayName(nextBaseName, nextLabel ?? undefined);
    }
  }

  if (Object.keys(values).length === 0) return;
  await db.update(schema.products).set(values).where(eq(schema.products.id, id));
  const [updated] = await db.select().from(schema.products).where(eq(schema.products.id, id));

  const sharedPatch: Record<string, unknown> = {};
  for (const field of SHARED_VARIANT_FIELDS) {
    if (field in values) sharedPatch[field] = values[field];
  }
  if ("reviewCount" in values) sharedPatch.reviewCount = values.reviewCount;
  if (updated?.variantGroup && Object.keys(sharedPatch).length > 0) {
    const siblings = await db
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.variantGroup, updated.variantGroup), ne(schema.products.id, id)));
    for (const sibling of siblings) {
      const siblingValues = { ...sharedPatch };
      if ("baseName" in sharedPatch) {
        siblingValues.name = displayName(sharedPatch.baseName as string, sibling.variantLabel ?? undefined);
      }
      await db.update(schema.products).set(siblingValues).where(eq(schema.products.id, sibling.id));
    }
  }

  await revalidateStorefrontProducts();
}

export async function saveProductGroup(
  items: { existingId: number | null; product: AdminProduct }[],
  deleteIds: number[],
) {
  await requireAccess("products");
  const normalizedItems = await Promise.all(
    items.map(async (entry) => ({
      existingId: entry.existingId,
      product: await normalizeProductMedia(entry.product),
    })),
  );
  const savedRows: {
    matchId: number;
    realId: number;
    slug: string;
    variantGroup: string;
    image: string;
    images: string[];
    reviews: AdminProduct["reviews"];
  }[] = [];

  await db.transaction(async (tx) => {
    const isBrandNewGroup = normalizedItems.length > 0 && normalizedItems.every((entry) => entry.existingId == null);
    let existingSlugs: Set<string> | null = null;
    let uniqueNewGroup: string | null = null;

    if (normalizedItems.some((entry) => entry.existingId == null)) {
      const existing = await tx
        .select({ slug: schema.products.slug, variantGroup: schema.products.variantGroup })
        .from(schema.products);
      existingSlugs = new Set(existing.map((r) => r.slug));

      if (isBrandNewGroup) {
        const takenGroups = new Set<string>();
        for (const r of existing) {
          takenGroups.add(r.slug);
          if (r.variantGroup) takenGroups.add(r.variantGroup);
        }
        const baseGroup = (
          normalizedItems[0]!.product.variantGroup ||
          normalizedItems[0]!.product.slug ||
          `product-${Date.now()}`
        ).slice(0, 64);
        let candidate = baseGroup;
        let g = 2;
        while (takenGroups.has(candidate)) {
          const suffix = `-${g++}`;
          candidate = `${baseGroup.slice(0, 64 - suffix.length)}${suffix}`;
        }
        uniqueNewGroup = candidate;
      }
    }

    for (const entry of normalizedItems) {
      const row = toRow(entry.product);
      if (uniqueNewGroup) {
        row.variantGroup = uniqueNewGroup;
      }
      if (entry.existingId == null && existingSlugs) {
        const base = (row.slug || `product-${Date.now()}`).slice(0, 64);
        let slugCandidate = base;
        let n = 2;
        while (existingSlugs.has(slugCandidate)) {
          const suffix = `-${n++}`;
          slugCandidate = `${base.slice(0, 64 - suffix.length)}${suffix}`;
        }
        existingSlugs.add(slugCandidate);
        row.slug = slugCandidate;
      }

      if (entry.existingId != null) {
        await tx.update(schema.products).set(row).where(eq(schema.products.id, entry.existingId));
        savedRows.push({
          matchId: entry.existingId,
          realId: entry.existingId,
          slug: row.slug,
          variantGroup: row.variantGroup,
          image: row.images[0] ?? "/images/product-thumb-1.png",
          images: row.images,
          reviews: row.reviews ?? undefined,
        });
      } else {
        const [res] = await tx.insert(schema.products).values(row);
        savedRows.push({
          matchId: entry.product.id,
          realId: Number(res.insertId),
          slug: row.slug,
          variantGroup: row.variantGroup,
          image: row.images[0] ?? "/images/product-thumb-1.png",
          images: row.images,
          reviews: row.reviews ?? undefined,
        });
      }
    }
    if (deleteIds.length > 0) {
      await tx.delete(schema.products).where(inArray(schema.products.id, deleteIds));
    }
  });

  await revalidateStorefrontProducts();
  return savedRows;
}

export async function removeProduct(id: number) {
  await requireAccess("products");
  await db.delete(schema.products).where(eq(schema.products.id, id));
  await revalidateStorefrontProducts();
}
