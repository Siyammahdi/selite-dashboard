import "server-only";
import { eq } from "drizzle-orm";
import type { Session } from "@/lib/auth";
import { db } from "./client";
import * as schema from "./schema";
import type {
  AdminOrder,
  AdminProduct,
  DashboardState,
  Expense,
  Investment,
  NewsletterSubscriber,
  Note,
  OrderItem,
  ProductCategory,
  Purchase,
  TeamMember,
} from "@/lib/types";

function canSee(session: Session, module: "finance" | "purchases" | "notes" | "subscribers") {
  return session.isOwner || session.access.includes(module);
}

function toAdminProduct(row: typeof schema.products.$inferSelect, categoryLabel: string): AdminProduct {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    baseName: row.baseName,
    variantLabel: row.variantLabel ?? undefined,
    colorHex: row.colorHex ?? undefined,
    variantGroup: row.variantGroup ?? undefined,
    category: row.category,
    categoryLabel,
    image: row.images[0] ?? "/images/product-thumb-1.png",
    images: row.images,
    code: row.code,
    stock: row.stock,
    lowStockThreshold: row.lowStockThreshold ?? undefined,
    unitsSold: row.unitsSold,
    sellingPrice: row.sellingPrice,
    purchasePrice: row.purchasePrice,
    active: row.active,
    rating: row.rating,
    shortDescription: row.shortDescription ?? undefined,
    description: row.description.join("\n"),
    metaDescription: row.metaDescription ?? undefined,
    internalNotes: row.internalNotes ?? undefined,
    reviews: row.reviews?.map((r) => ({ ...r, text: r.text ?? "" })),
    returnPolicy: row.returnPolicy ?? undefined,
  };
}

function toAdminOrder(
  row: typeof schema.orders.$inferSelect,
  items: typeof schema.orderItems.$inferSelect[],
): AdminOrder {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    customer: row.customer,
    phone: row.phone,
    email: row.email ?? undefined,
    address: row.address,
    zone: row.zone as AdminOrder["zone"],
    category: row.category,
    amount: row.amount,
    courier: row.courier,
    channel: (row.channel ?? undefined) as AdminOrder["channel"],
    status: row.status as AdminOrder["status"],
    paymentStatus: (row.paymentStatus ?? undefined) as AdminOrder["paymentStatus"],
    paymentMethod: (row.paymentMethod ?? undefined) as AdminOrder["paymentMethod"],
    notes: row.notes ?? undefined,
    subtotal: row.subtotal,
    discount: row.discount ?? 0,
    deliveryCharge: row.deliveryCharge,
    items: items.map(
      (i): OrderItem => ({
        id: i.productId ?? 0,
        name: i.name,
        price: i.price,
        quantity: i.quantity,
        image: i.image ?? undefined,
      }),
    ),
  };
}

/** Scoped to the caller's own access: a team member restricted to "orders" never receives
 * finance/purchases/notes/team data in the payload — not even for client-side inspection — only
 * the owner and members with the matching module see those rows at all. Products/categories/
 * orders stay universally visible since other modules (e.g. taking an order) read from them. */
export async function getDashboardState(session: Session): Promise<DashboardState> {
  const [
    categoryRows,
    productRows,
    orderRows,
    orderItemRows,
    expenseRows,
    expenseCategoryRows,
    investmentRows,
    investCategoryRows,
    purchaseRows,
    noteRows,
    teamMemberRows,
    subscriberRows,
  ] = await Promise.all([
    db.select().from(schema.categories),
    db.select().from(schema.products),
    db.select().from(schema.orders),
    db.select().from(schema.orderItems),
    canSee(session, "finance") ? db.select().from(schema.expenses) : [],
    canSee(session, "finance") ? db.select().from(schema.expenseCategories) : [],
    canSee(session, "finance") ? db.select().from(schema.investments) : [],
    canSee(session, "finance") ? db.select().from(schema.investCategories) : [],
    canSee(session, "purchases") ? db.select().from(schema.purchases) : [],
    canSee(session, "notes") ? db.select().from(schema.notes) : [],
    session.isOwner ? db.select().from(schema.teamMembers) : [],
    canSee(session, "subscribers") ? db.select().from(schema.newsletterSubscribers) : [],
  ]);

  const categoryName = new Map(categoryRows.map((c) => [c.slug, c.name]));
  const itemsByOrder = new Map<string, typeof schema.orderItems.$inferSelect[]>();
  for (const item of orderItemRows) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }

  const categories: ProductCategory[] = categoryRows.map((c) => ({
    slug: c.slug,
    name: c.name,
    mainCategory: c.mainCategory as ProductCategory["mainCategory"],
    description: c.description ?? undefined,
    image: c.image ?? undefined,
    active: c.active,
    internalNotes: c.internalNotes ?? undefined,
  }));

  const products: AdminProduct[] = productRows.map((p) =>
    toAdminProduct(p, categoryName.get(p.category) ?? p.category),
  );

  const orders: AdminOrder[] = orderRows
    .map((o) => toAdminOrder(o, itemsByOrder.get(o.id) ?? []))
    .sort((a, b) => {
      const seqA = /^SL-(\d+)$/i.exec(a.id)?.[1];
      const seqB = /^SL-(\d+)$/i.exec(b.id)?.[1];
      if (seqA && seqB) return Number(seqB) - Number(seqA);
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });

  const expenses: Expense[] = expenseRows.map((e) => ({
    id: e.id,
    name: e.name,
    category: e.category,
    amount: e.amount,
    date: e.date,
    details: e.details ?? undefined,
    notes: e.notes ?? undefined,
    documentName: e.documentName ?? undefined,
  }));

  const investments: Investment[] = investmentRows.map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    amount: i.amount,
    date: i.date,
    details: i.details ?? undefined,
    notes: i.notes ?? undefined,
  }));

  const purchases: Purchase[] = purchaseRows.map((p) => ({
    id: p.id,
    productId: p.productId,
    product: p.product,
    category: p.category,
    quantity: p.quantity,
    purchasePrice: p.purchasePrice,
    vendor: p.vendor,
    date: p.date,
    kind: p.kind as Purchase["kind"],
    details: p.details ?? undefined,
    notes: p.notes ?? undefined,
    documentName: p.documentName ?? undefined,
  }));

  const notes: Note[] = noteRows.map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    createdAt: n.createdAt.toISOString(),
    pinned: n.pinned,
  }));

  const teamMembers: TeamMember[] = teamMemberRows.map((m) => ({
    id: m.id,
    name: m.name,
    email: m.email,
    phone: m.phone,
    access: m.access as TeamMember["access"],
    active: m.active,
  }));

  const subscribers: NewsletterSubscriber[] = subscriberRows
    .map((s) => ({
      email: s.email,
      subscribedAt: s.subscribedAt.toISOString(),
      active: s.active,
    }))
    .sort((a, b) => b.subscribedAt.localeCompare(a.subscribedAt));

  return {
    products,
    categories,
    orders,
    expenses,
    expenseCategories: expenseCategoryRows.map((c) => c.name),
    investments,
    investCategories: investCategoryRows.map((c) => c.name),
    purchases,
    notes,
    teamMembers,
    subscribers,
  };
}

export async function getCategoryLabel(slug: string) {
  const [row] = await db.select().from(schema.categories).where(eq(schema.categories.slug, slug));
  return row?.name ?? slug;
}
