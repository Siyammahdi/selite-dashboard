/** Fixed top-level categories every sub-category belongs to — matches the storefront's main nav. */
export const MAIN_CATEGORIES = [
  { slug: "men", name: "Men" },
  { slug: "women", name: "Women" },
  { slug: "kids", name: "Kids" },
  { slug: "accessories", name: "Accessories" },
] as const;

export type MainCategorySlug = (typeof MAIN_CATEGORIES)[number]["slug"];

export type ProductCategory = {
  slug: string;
  name: string;
  /** One of MAIN_CATEGORIES' slugs. The category itself (what products pick) acts as the sub-category. */
  mainCategory: MainCategorySlug;
  description?: string;
  image?: string;
  active: boolean;
  internalNotes?: string;
};

export type OrderStatus =
  | "New Order"
  | "In Process"
  | "Shipped"
  | "Delivered"
  | "Cancelled"
  | "Return";

export type PaymentStatus = "Unpaid" | "Partial" | "Paid";
export type PaymentMethod = "COD" | "bKash" | "Nagad" | "Card" | "Bank Transfer";
export type OrderChannel = "Website" | "Facebook" | "Instagram" | "Phone" | "Walk-in";

export type ProductReview = {
  id: string;
  name: string;
  profession: string;
  rating: number;
  image: string;
  text: string;
};

export type AdminProduct = {
  id: number;
  slug: string;
  name: string;
  /** Shared display name across every color variant in this product's `variantGroup` — e.g.
   * "Fashion Bag" while `name` is "Fashion Bag - Black" for one specific variant row. */
  baseName: string;
  /** Color/size label for this one variant row (e.g. "Black"). Empty for a product with no
   * variants. Rows sharing a non-empty `variantGroup` are the same product's color options. */
  variantLabel?: string;
  colorHex?: string;
  variantGroup?: string;
  category: string;
  categoryLabel: string;
  image: string;
  images?: string[];
  code: string;
  stock: number;
  lowStockThreshold?: number;
  unitsSold: number;
  sellingPrice: number;
  purchasePrice: number;
  active: boolean;
  rating: number;
  shortDescription?: string;
  description?: string;
  metaDescription?: string;
  internalNotes?: string;
  reviews?: ProductReview[];
  returnPolicy?: string;
};

/** Fields shared across every variant row in a product's `variantGroup` — editing one of these
 * on any variant propagates to all its siblings, server-side, so "update the price" always means
 * every color option, not just the one card you happened to open. */
export const SHARED_VARIANT_FIELDS = [
  "baseName",
  "category",
  "sellingPrice",
  "purchasePrice",
  "active",
  "rating",
  "shortDescription",
  "description",
  "metaDescription",
  "internalNotes",
  "reviews",
  "returnPolicy",
] as const satisfies readonly (keyof AdminProduct)[];

export type OrderItem = {
  id: number;
  name: string;
  price: number;
  quantity: number;
  image?: string;
};

export type AdminOrder = {
  id: string;
  createdAt: string;
  customer: string;
  phone: string;
  email?: string;
  address: string;
  zone: "inside" | "outside";
  category: string;
  amount: number;
  courier: string;
  channel?: OrderChannel;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  discount?: number;
  deliveryCharge: number;
};

export type Expense = {
  id: string;
  name: string;
  category: string;
  amount: number;
  date: string;
  details?: string;
  notes?: string;
  documentName?: string;
};

export type Investment = {
  id: string;
  name: string;
  category: string;
  amount: number;
  date: string;
  details?: string;
  notes?: string;
};

export type Purchase = {
  id: string;
  productId: number | null;
  product: string;
  category: string;
  quantity: number;
  purchasePrice: number;
  vendor: string;
  date: string;
  kind: "product" | "others";
  details?: string;
  notes?: string;
  documentName?: string;
};

export type Note = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  pinned: boolean;
};

export const ACCESS_MODULES = ["orders", "products", "finance", "purchases", "notes", "subscribers"] as const;
export type AccessModule = (typeof ACCESS_MODULES)[number];

export const ACCESS_MODULE_LABELS: Record<AccessModule, string> = {
  orders: "Orders",
  products: "Products",
  finance: "Finance",
  purchases: "Purchases",
  notes: "Notes",
  subscribers: "Subscriber",
};

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  phone: string;
  /** Which sections this user can access. All modules present == full access. */
  access: AccessModule[];
  active: boolean;
};

/** An email collected from the storefront's newsletter signup form. */
export type NewsletterSubscriber = {
  email: string;
  subscribedAt: string;
  active: boolean;
};

export type DashboardState = {
  products: AdminProduct[];
  categories: ProductCategory[];
  orders: AdminOrder[];
  expenses: Expense[];
  expenseCategories: string[];
  investments: Investment[];
  investCategories: string[];
  purchases: Purchase[];
  notes: Note[];
  teamMembers: TeamMember[];
  subscribers: NewsletterSubscriber[];
};
