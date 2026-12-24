import {
  boolean,
  double,
  int,
  json,
  longtext,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

// Human-readable display-id counters (SL-0001, EXP-0001, INV-0001…), incremented atomically
// via `nextSequence()` in lib/db/client.ts.
export const idSequences = mysqlTable("id_sequences", {
  name: varchar("name", { length: 64 }).primaryKey(),
  nextVal: int("next_val").notNull().default(0),
});

export const categories = mysqlTable("categories", {
  slug: varchar("slug", { length: 191 }).primaryKey(),
  name: text("name").notNull(),
  // One of the fixed MAIN_CATEGORIES slugs (men/women/kids/accessories) — every sub-category the
  // admin creates belongs to exactly one of these.
  mainCategory: varchar("main_category", { length: 64 }).notNull(),
  description: text("description"),
  image: longtext("image"),
  active: boolean("active").notNull().default(true),
  internalNotes: text("internal_notes"),
});

export const products = mysqlTable("products", {
  id: int("id").primaryKey().autoincrement(),
  slug: varchar("slug", { length: 191 }).notNull().unique(),
  name: text("name").notNull(),
  baseName: text("base_name").notNull(),
  variantLabel: varchar("variant_label", { length: 191 }),
  colorHex: varchar("color_hex", { length: 32 }),
  variantGroup: varchar("variant_group", { length: 191 }),
  category: varchar("category", { length: 191 })
    .notNull()
    .references(() => categories.slug),
  sellingPrice: int("selling_price").notNull(),
  purchasePrice: int("purchase_price").notNull(),
  oldPrice: int("old_price"),
  images: json("images").$type<string[]>().notNull(),
  description: json("description").$type<string[]>().notNull(),
  code: varchar("code", { length: 191 }).notNull(),
  rating: double("rating").notNull().default(0),
  reviewCount: int("review_count").notNull().default(0),
  stock: int("stock").notNull().default(0),
  lowStockThreshold: int("low_stock_threshold"),
  unitsSold: int("units_sold").notNull().default(0),
  active: boolean("active").notNull().default(true),
  shortDescription: text("short_description"),
  metaDescription: text("meta_description"),
  internalNotes: text("internal_notes"),
  returnPolicy: text("return_policy"),
  reviews: json("reviews").$type<
    { id: string; name: string; profession: string; rating: number; image: string; text: string }[]
  >(),
});

export const orders = mysqlTable("orders", {
  id: varchar("id", { length: 64 }).primaryKey(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  customer: text("customer").notNull(),
  phone: varchar("phone", { length: 64 }).notNull(),
  email: varchar("email", { length: 191 }),
  address: text("address").notNull(),
  zone: varchar("zone", { length: 32 }).notNull(),
  category: varchar("category", { length: 191 }).notNull(),
  amount: int("amount").notNull(),
  courier: varchar("courier", { length: 64 }).notNull(),
  channel: varchar("channel", { length: 64 }),
  status: varchar("status", { length: 64 }).notNull(),
  paymentStatus: varchar("payment_status", { length: 64 }),
  paymentMethod: varchar("payment_method", { length: 64 }),
  notes: text("notes"),
  subtotal: int("subtotal").notNull(),
  discount: int("discount").notNull().default(0),
  deliveryCharge: int("delivery_charge").notNull(),
});

export const orderItems = mysqlTable("order_items", {
  id: int("id").primaryKey().autoincrement(),
  orderId: varchar("order_id", { length: 64 })
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: int("product_id"),
  name: text("name").notNull(),
  price: int("price").notNull(),
  quantity: int("quantity").notNull(),
  image: longtext("image"),
});

export const expenseCategories = mysqlTable("expense_categories", {
  name: varchar("name", { length: 191 }).primaryKey(),
});

export const expenses = mysqlTable("expenses", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: text("name").notNull(),
  category: varchar("category", { length: 191 }).notNull(),
  amount: int("amount").notNull(),
  date: varchar("date", { length: 64 }).notNull(),
  details: text("details"),
  notes: text("notes"),
  documentName: text("document_name"),
});

export const investCategories = mysqlTable("invest_categories", {
  name: varchar("name", { length: 191 }).primaryKey(),
});

export const investments = mysqlTable("investments", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: text("name").notNull(),
  category: varchar("category", { length: 191 }).notNull(),
  amount: int("amount").notNull(),
  date: varchar("date", { length: 64 }).notNull(),
  details: text("details"),
  notes: text("notes"),
});

export const purchases = mysqlTable("purchases", {
  id: varchar("id", { length: 64 }).primaryKey(),
  productId: int("product_id"),
  product: text("product").notNull(),
  category: varchar("category", { length: 191 }).notNull(),
  quantity: int("quantity").notNull(),
  purchasePrice: int("purchase_price").notNull(),
  vendor: text("vendor").notNull(),
  date: varchar("date", { length: 64 }).notNull(),
  kind: varchar("kind", { length: 32 }).notNull(),
  details: text("details"),
  notes: text("notes"),
  documentName: text("document_name"),
});

export const notes = mysqlTable("notes", {
  id: varchar("id", { length: 64 }).primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  pinned: boolean("pinned").notNull().default(false),
});

export const teamMembers = mysqlTable("team_members", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: text("name").notNull(),
  email: varchar("email", { length: 191 }).notNull().unique(),
  phone: varchar("phone", { length: 64 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  access: json("access").$type<string[]>().notNull(),
  active: boolean("active").notNull().default(true),
});

export const newsletterSubscribers = mysqlTable("newsletter_subscribers", {
  email: varchar("email", { length: 191 }).primaryKey(),
  subscribedAt: timestamp("subscribed_at", { mode: "date" }).notNull().defaultNow(),
  active: boolean("active").notNull().default(true),
});
