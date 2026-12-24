"use client";

import { useState } from "react";
import { getCatalogProduct } from "@/lib/catalog";
import { CategoryDrawer } from "@/components/products/category-drawer";
import { Drawer } from "@/components/ui/drawer";
import { FieldShell, NumberInput, SelectField, TextArea, TextInput } from "@/components/ui/form-fields";
import { ImageTile } from "@/components/ui/image-tile";
import { PlusIcon, StarIcon, TrashIcon } from "@/components/ui/icons";
import { Stepper } from "@/components/ui/stepper";
import { parseMoney, slugify } from "@/lib/form-utils";
import { deleteProduct, saveProductGroup, useDashboard } from "@/lib/stores/dashboard";
import { pushToast } from "@/lib/stores/ui";
import { MAIN_CATEGORIES, type AdminProduct, type MainCategorySlug, type ProductReview } from "@/lib/types";

const STEPS = ["Details", "Variants", "Description", "Review", "Return"] as const;

type ProductDrawerProps = {
  open: boolean;
  product?: AdminProduct | null;
  onClose: () => void;
};

/** One color option's own fields — everything else on the product (price, category,
 * description, …) is shared across every variant in the group. `id: null` means this row
 * doesn't exist in the DB yet. */
type VariantRow = {
  key: string;
  id: number | null;
  slug: string | null;
  label: string;
  colorHex: string;
  images: string[];
  stock: string;
  lowStockThreshold: string;
  code: string;
  unitsSold: number;
  rating: number;
};

function toVariantRow(p: AdminProduct): VariantRow {
  return {
    key: `v-${p.id}`,
    id: p.id,
    slug: p.slug,
    label: p.variantLabel ?? "",
    colorHex: p.colorHex ?? "",
    images: p.images && p.images.length > 0 ? p.images : [p.image],
    stock: String(p.stock),
    lowStockThreshold: String(p.lowStockThreshold ?? 5),
    code: p.code,
    unitsSold: p.unitsSold,
    rating: p.rating,
  };
}

function blankVariantRow(code: string): VariantRow {
  return {
    key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    id: null,
    slug: null,
    label: "",
    colorHex: "",
    images: [],
    stock: "10",
    lowStockThreshold: "5",
    code,
    unitsSold: 0,
    rating: 5,
  };
}

function productDefaults(product?: AdminProduct | null) {
  if (product) {
    const catalog = getCatalogProduct(product.id);
    return {
      baseName: product.baseName || product.name,
      category: product.category,
      shortDescription: product.shortDescription ?? "",
      metaDescription: product.metaDescription ?? "",
      sellingPrice: String(product.sellingPrice),
      purchasePrice: String(product.purchasePrice),
      active: product.active,
      internalNotes: product.internalNotes ?? "",
      description: product.description ?? catalog?.description.join("\n\n") ?? "",
      reviews: (product.reviews ?? []).map((r) => ({ ...r, text: r.text ?? "" })),
      returnPolicy:
        product.returnPolicy ??
        "Unused items can be returned within 7 days of delivery with original packaging.",
    };
  }
  return {
    baseName: "",
    category: "",
    shortDescription: "",
    metaDescription: "",
    sellingPrice: "",
    purchasePrice: "",
    active: true,
    internalNotes: "",
    description: "",
    reviews: [] as ProductReview[],
    returnPolicy: "Unused items can be returned within 7 days of delivery.",
  };
}

function RatingInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="flex h-[42px] items-center gap-1 rounded border border-stone bg-white px-3">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={n <= value ? "text-flame" : "text-stone"}
        >
          <StarIcon className="size-4" filled={n <= value} />
        </button>
      ))}
    </div>
  );
}

function ReviewCard({
  review,
  onChange,
  onRemove,
}: {
  review: ProductReview;
  onChange: (patch: Partial<ProductReview>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-[#fcf2e3] p-2">
      <TextInput label="Reviewer name" value={review.name} onChange={(v) => onChange({ name: v })} />
      <div className="grid grid-cols-2 gap-4">
        <TextInput label="Profession" value={review.profession} onChange={(v) => onChange({ profession: v })} />
        <FieldShell label="Rating">
          <RatingInput value={review.rating} onChange={(v) => onChange({ rating: v })} />
        </FieldShell>
      </div>
      <TextArea
        label="Review text"
        rows={3}
        value={review.text}
        onChange={(v) => onChange({ text: v })}
        placeholder="What did the customer say about this product?"
      />
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-sm text-ink">Person Image</span>
          <div className="w-[106px]">
            <ImageTile
              src={review.image || undefined}
              maxDimension={256}
              onPick={(dataUrl) => onChange({ image: dataUrl })}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove review"
          className="flex size-7 shrink-0 items-center justify-center rounded text-ink/60 transition hover:bg-white hover:text-[#d00036]"
        >
          <TrashIcon className="size-4" />
        </button>
      </div>
    </div>
  );
}

function VariantCard({
  variant,
  index,
  onChange,
  onRemove,
  removable,
  error,
}: {
  variant: VariantRow;
  index: number;
  onChange: (patch: Partial<VariantRow>) => void;
  onRemove: () => void;
  removable: boolean;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-stone bg-white p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">{variant.label || `Variant ${index + 1}`}</p>
        {removable ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove color variant"
            className="flex size-7 shrink-0 items-center justify-center rounded text-ink/60 transition hover:bg-snow hover:text-[#d00036]"
          >
            <TrashIcon className="size-4" />
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-4">
        <TextInput
          label="Color name"
          placeholder="e.g. Black"
          value={variant.label}
          onChange={(v) => onChange({ label: v })}
          error={error}
        />
        <FieldShell label="Swatch">
          <input
            type="color"
            value={variant.colorHex || "#888888"}
            onChange={(e) => onChange({ colorHex: e.target.value })}
            className="h-[42px] w-[50px] cursor-pointer rounded border border-stone bg-white p-1"
            aria-label="Color swatch"
          />
        </FieldShell>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <NumberInput label="Available Stock" min={0} value={variant.stock} onChange={(v) => onChange({ stock: v })} />
        <NumberInput
          label="Low Stock Count"
          min={0}
          value={variant.lowStockThreshold}
          onChange={(v) => onChange({ lowStockThreshold: v })}
        />
      </div>
      <TextInput label="Product Code / SKU" value={variant.code} onChange={(v) => onChange({ code: v })} />
      <FieldShell label="Images">
        <div className="grid grid-cols-4 gap-2">
          {variant.images.map((src, i) => (
            <ImageTile
              key={`${src}-${i}`}
              src={src}
              onPick={(dataUrl) =>
                onChange({ images: variant.images.map((s, idx) => (idx === i ? dataUrl : s)) })
              }
              onRemove={() => onChange({ images: variant.images.filter((_, idx) => idx !== i) })}
            />
          ))}
          <ImageTile onPick={(dataUrl) => onChange({ images: [...variant.images, dataUrl] })} />
        </div>
      </FieldShell>
    </div>
  );
}

export function ProductDrawer({ open, product, onClose }: ProductDrawerProps) {
  if (!open) return null;
  return <ProductDrawerForm key={product?.id ?? "create"} product={product} onClose={onClose} />;
}

function ProductDrawerForm({
  product,
  onClose,
}: {
  product?: AdminProduct | null;
  onClose: () => void;
}) {
  const { categories, products: allProducts } = useDashboard();
  const editing = Boolean(product);
  const initial = productDefaults(product);

  const siblings = product
    ? product.variantGroup
      ? allProducts.filter((p) => p.variantGroup === product.variantGroup).sort((a, b) => a.id - b.id)
      : [product]
    : [];

  const [stepIndex, setStepIndex] = useState(0);
  const [baseName, setBaseName] = useState(initial.baseName);
  const [category, setCategory] = useState(initial.category || categories[0]?.slug || "");
  const [mainCategory, setMainCategory] = useState<MainCategorySlug>(
    categories.find((c) => c.slug === category)?.mainCategory ?? MAIN_CATEGORIES[0].slug,
  );
  const [categoryDrawerOpen, setCategoryDrawerOpen] = useState(false);
  const subCategories = categories.filter((c) => c.mainCategory === mainCategory);
  const mainCategoryLabel = MAIN_CATEGORIES.find((c) => c.slug === mainCategory)?.name ?? mainCategory;

  function handleMainCategoryChange(next: MainCategorySlug) {
    setMainCategory(next);
    const stillValid = categories.find((c) => c.slug === category)?.mainCategory === next;
    if (!stillValid) setCategory(categories.find((c) => c.mainCategory === next)?.slug ?? "");
  }
  const [shortDescription, setShortDescription] = useState(initial.shortDescription);
  const [metaDescription, setMetaDescription] = useState(initial.metaDescription);
  const [sellingPrice, setSellingPrice] = useState(initial.sellingPrice);
  const [purchasePrice, setPurchasePrice] = useState(initial.purchasePrice);
  const [active, setActive] = useState(initial.active);
  const [internalNotes, setInternalNotes] = useState(initial.internalNotes);
  const [description, setDescription] = useState(initial.description);
  const [reviews, setReviews] = useState<ProductReview[]>(initial.reviews);
  const [returnPolicy, setReturnPolicy] = useState(initial.returnPolicy);
  const [variants, setVariants] = useState<VariantRow[]>(() =>
    siblings.length > 0 ? siblings.map(toVariantRow) : [blankVariantRow(`NEW${Date.now().toString().slice(-4)}`)],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  function validateDetails() {
    const next: Record<string, string> = {};
    if (!baseName.trim()) next.baseName = "Product name is required";
    if (!category) next.category = "Select a sub category";
    if (!parseMoney(sellingPrice)) next.sellingPrice = "Enter selling price";
    if (!parseMoney(purchasePrice) && purchasePrice !== "0") next.purchasePrice = "Enter purchase price";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function validateVariants() {
    const next: Record<string, string> = {};
    variants.forEach((v, i) => {
      if (v.stock === "" || Number.isNaN(Number(v.stock))) next[`variant-${i}`] = "Enter stock quantity";
    });
    setErrors((prev) => ({ ...prev, ...next }));
    return Object.keys(next).length === 0;
  }

  function updateVariant(key: string, patch: Partial<VariantRow>) {
    setVariants((prev) => prev.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  }

  function addVariant() {
    setVariants((prev) => [...prev, blankVariantRow(`NEW${Date.now().toString().slice(-4)}`)]);
  }

  function removeVariant(key: string) {
    setVariants((prev) => (prev.length > 1 ? prev.filter((v) => v.key !== key) : prev));
  }

  function updateReview(id: string, patch: Partial<ProductReview>) {
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function addReview() {
    setReviews((prev) => [
      ...prev,
      { id: `review-${Date.now()}`, name: "", profession: "", rating: 5, image: "", text: "" },
    ]);
  }

  function removeReview(id: string) {
    setReviews((prev) => prev.filter((r) => r.id !== id));
  }

  async function handleSave() {
    if (saving) return;
    if (!validateDetails() || !validateVariants()) {
      setStepIndex(!validateDetails() ? 0 : 1);
      pushToast("Complete the required fields", "error");
      return;
    }

    const trimmedBaseName = baseName.trim();
    const baseSlug = slugify(trimmedBaseName) || `product-${Date.now()}`;
    const takenSlugs = new Set(
      allProducts.filter((p) => !siblings.some((s) => s.id === p.id)).map((p) => p.slug),
    );
    const takenGroups = new Set(
      allProducts
        .filter((p) => !siblings.some((s) => s.id === p.id))
        .flatMap((p) => [p.variantGroup, p.slug].filter((v): v is string => Boolean(v))),
    );

    // Editing an existing product keeps its variantGroup so color options stay grouped; creating
    // a new product must always claim a fresh variantGroup so similar names never merge.
    let variantGroup = product?.variantGroup || product?.slug || baseSlug;
    if (!editing) {
      let candidate = baseSlug;
      let g = 2;
      while (takenGroups.has(candidate)) {
        const suffix = `-${g++}`;
        candidate = `${baseSlug.slice(0, 64 - suffix.length)}${suffix}`;
      }
      variantGroup = candidate;
    }

    const slugPrefix = editing ? baseSlug : variantGroup;
    const categoryLabel = categories.find((c) => c.slug === category)?.name ?? category;

    const validReviews = reviews.filter((r) => r.name.trim().length > 0);
    const computedRating =
      validReviews.length > 0
        ? Math.round((validReviews.reduce((sum, r) => sum + r.rating, 0) / validReviews.length) * 10) / 10
        : undefined;

    const batch: { existingId: number | null; product: AdminProduct }[] = [];
    for (const [idx, row] of variants.entries()) {
      let slug = row.slug;
      if (!slug) {
        const labelSlug = slugify(row.label.trim());
        const wanted = labelSlug ? `${slugPrefix}-${labelSlug}`.slice(0, 64).replace(/-+$/, "") : slugPrefix;
        slug = wanted;
        let n = 2;
        while (takenSlugs.has(slug)) {
          const suffix = `-${n++}`;
          slug = `${wanted.slice(0, 64 - suffix.length)}${suffix}`;
        }
        takenSlugs.add(slug);
      }

      const payload: AdminProduct = {
        id: row.id ?? -(Date.now() + idx + 1),
        slug,
        baseName: trimmedBaseName,
        name: row.label.trim() ? `${trimmedBaseName} - ${row.label.trim()}` : trimmedBaseName,
        variantLabel: row.label.trim() || undefined,
        colorHex: row.colorHex || undefined,
        variantGroup,
        category,
        categoryLabel,
        image: row.images[0] ?? "/images/product-thumb-1.png",
        images: row.images,
        code: row.code.trim() || `NEW${Date.now().toString().slice(-4)}`,
        stock: Math.max(0, Math.floor(parseMoney(row.stock))),
        lowStockThreshold: Math.max(0, Math.floor(parseMoney(row.lowStockThreshold)) || 5),
        unitsSold: row.unitsSold,
        sellingPrice: parseMoney(sellingPrice),
        purchasePrice: parseMoney(purchasePrice),
        active,
        rating: computedRating ?? row.rating,
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        metaDescription: metaDescription.trim(),
        internalNotes: internalNotes.trim(),
        reviews,
        returnPolicy: returnPolicy.trim(),
      };

      batch.push({ existingId: row.id, product: payload });
    }

    const currentIds = new Set(variants.map((v) => v.id).filter((id): id is number => id != null));
    const deleteIds = siblings.filter((s) => !currentIds.has(s.id)).map((s) => s.id);

    setSaving(true);
    const ok = await saveProductGroup(batch, deleteIds);
    setSaving(false);
    if (!ok) return;

    pushToast(editing ? "Product updated" : "Product added to collection");
    onClose();
  }

  function handleDelete() {
    if (!product) return;
    const label = siblings.length > 1 ? `“${baseName}” and all ${siblings.length} color options` : `“${product.name}”`;
    if (!window.confirm(`Delete ${label}?`)) return;
    for (const sibling of siblings) deleteProduct(sibling.id);
    pushToast("Product deleted", "info");
    onClose();
  }

  const step = STEPS[stepIndex];
  const isLastStep = stepIndex === STEPS.length - 1;

  function handleNext() {
    if (stepIndex === 0 && !validateDetails()) {
      pushToast("Complete product details", "error");
      return;
    }
    if (stepIndex === 1 && !validateVariants()) {
      pushToast("Complete the color variant fields", "error");
      return;
    }
    setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
  }

  return (
    <Drawer
      open
      title={editing ? "Edit Product" : "Add New Item"}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={isLastStep ? handleSave : handleNext}
              className="rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-lime transition hover:bg-ink disabled:opacity-60"
            >
              {isLastStep ? (saving ? "Saving…" : editing ? "Save Change" : "Add Product") : "Next"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-[29px] py-2.5 text-sm font-semibold text-ink transition hover:bg-snow"
            >
              Cancel
            </button>
          </div>
          {editing ? (
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-lg border-[0.5px] border-[#d00036] bg-[#f9e4ea] px-8 py-2.5 text-sm font-semibold text-[#d00036] transition hover:bg-[#f3d0da]"
            >
              Delete
            </button>
          ) : null}
        </div>
      }
    >
      <div className="flex h-full flex-col">
        <div className="pb-4">
          <Stepper steps={STEPS} current={stepIndex} onSelect={setStepIndex} />
        </div>

        {step === "Details" ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex flex-col gap-2 pb-4">
              <TextInput
                label="Product Name"
                value={baseName}
                onChange={setBaseName}
                error={errors.baseName}
              />
              <p className="text-xs text-ink/50">
                Shared across every color option below — price, category and description too. Only stock, SKU,
                images and the color itself are set per variant.
              </p>
              <TextArea
                label="Short Description"
                rows={2}
                placeholder="Brief 1–2 line summary shown under the price on the product page"
                value={shortDescription}
                onChange={setShortDescription}
              />
              <TextArea label="Meta Description" rows={3} value={metaDescription} onChange={setMetaDescription} />
              <SelectField
                label="Main Category"
                value={mainCategory}
                onChange={(v) => handleMainCategoryChange(v as MainCategorySlug)}
                options={MAIN_CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))}
              />
              <div className="flex flex-col gap-1.5">
                <SelectField
                  label="Sub Category"
                  value={category}
                  onChange={setCategory}
                  options={subCategories.map((c) => ({
                    value: c.slug,
                    label: c.active ? c.name : `${c.name} (Inactive)`,
                  }))}
                  placeholder={
                    subCategories.length === 0
                      ? `No sub categories under ${mainCategoryLabel} yet`
                      : "Select sub category…"
                  }
                  emptyMessage={`No sub categories under ${mainCategoryLabel} yet`}
                  error={errors.category}
                  footerAction={{ label: "Add New Sub Category", onClick: () => setCategoryDrawerOpen(true) }}
                />
                {subCategories.length === 0 ? (
                  <p className="text-xs text-ink/55">
                    No sub categories exist under {mainCategoryLabel} yet.{" "}
                    <button
                      type="button"
                      onClick={() => setCategoryDrawerOpen(true)}
                      className="font-semibold text-forest underline underline-offset-2 hover:text-ink"
                    >
                      Add one now
                    </button>
                  </p>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <NumberInput
                  label="Selling Price"
                  min={0}
                  value={sellingPrice}
                  onChange={setSellingPrice}
                  error={errors.sellingPrice}
                />
                <NumberInput
                  label="Purchase Price"
                  min={0}
                  value={purchasePrice}
                  onChange={setPurchasePrice}
                  error={errors.purchasePrice}
                />
              </div>
              <SelectField
                label="Activity Status"
                value={active ? "active" : "inactive"}
                onChange={(v) => setActive(v === "active")}
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
              />
              <TextArea label="Internal notes" rows={3} value={internalNotes} onChange={setInternalNotes} />
            </div>
          </div>
        ) : null}

        {step === "Variants" ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex flex-col gap-3 pb-4">
              <p className="text-xs text-ink/50">
                Add a card per color option. Each has its own stock, SKU and photos — the name, price and category
                above apply to all of them.
              </p>
              {variants.map((v, i) => (
                <VariantCard
                  key={v.key}
                  variant={v}
                  index={i}
                  onChange={(patch) => updateVariant(v.key, patch)}
                  onRemove={() => removeVariant(v.key)}
                  removable={variants.length > 1}
                  error={errors[`variant-${i}`]}
                />
              ))}
              <button
                type="button"
                onClick={addVariant}
                className="flex items-center gap-2 self-start rounded-md px-1 py-1 text-sm text-ink transition hover:text-forest"
              >
                <PlusIcon className="size-2.5" />
                Add Color Variant
              </button>
            </div>
          </div>
        ) : null}

        {step === "Description" ? (
          <TextArea label="Description" value={description} onChange={setDescription} fill />
        ) : null}

        {step === "Review" ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex flex-col gap-3 pb-4">
              {reviews.length === 0 ? (
                <p className="rounded-lg border border-dashed border-stone p-4 text-center text-sm text-ink/60">
                  No reviews added yet.
                </p>
              ) : (
                reviews.map((review) => (
                  <ReviewCard
                    key={review.id}
                    review={review}
                    onChange={(patch) => updateReview(review.id, patch)}
                    onRemove={() => removeReview(review.id)}
                  />
                ))
              )}
              <button
                type="button"
                onClick={addReview}
                className="flex items-center gap-2 self-start rounded-md px-1 py-1 text-sm text-ink transition hover:text-forest"
              >
                <PlusIcon className="size-2.5" />
                Add New
              </button>
            </div>
          </div>
        ) : null}

        {step === "Return" ? (
          <TextArea label="Return Policy" value={returnPolicy} onChange={setReturnPolicy} fill />
        ) : null}
      </div>

      <CategoryDrawer
        open={categoryDrawerOpen}
        onClose={() => setCategoryDrawerOpen(false)}
        onCreated={(created) => {
          setMainCategory(created.mainCategory);
          setCategory(created.slug);
          setErrors((prev) => ({ ...prev, category: "" }));
        }}
        defaultMainCategory={mainCategory}
      />
    </Drawer>
  );
}
