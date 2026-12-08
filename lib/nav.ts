import type { AccessModule } from "@/lib/types";

type NavItem = { label: string; href: string; icon: string; module?: AccessModule; ownerOnly?: boolean };

/** `module` says which access area a link needs; `ownerOnly` routes (Roles) never show for team
 * members even with every module checked. No `module`/`ownerOnly` (the overview page) means
 * every active, logged-in user can see it. */
export const navItems: readonly NavItem[] = [
  { label: "Dashboard", href: "/", icon: "/icons/nav-dashboard.svg" },
  { label: "Orders", href: "/orders", icon: "/icons/nav-orders.svg", module: "orders" },
  { label: "Products", href: "/products", icon: "/icons/nav-products.svg", module: "products" },
  { label: "Finance", href: "/finance", icon: "/icons/nav-finance.svg", module: "finance" },
  { label: "Purchases", href: "/purchases", icon: "/icons/nav-purchases.svg", module: "purchases" },
  { label: "Roles & Permission", href: "/roles", icon: "/icons/nav-roles.svg", ownerOnly: true },
  { label: "Notes", href: "/notes", icon: "/icons/nav-notes.svg", module: "notes" },
  { label: "Subscriber", href: "/subscribers", icon: "/icons/nav-subscribers.svg", module: "subscribers" },
];

export type NavHref = (typeof navItems)[number]["href"];

export const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/orders": "Orders",
  "/products": "Product Management",
  "/finance": "Finance",
  "/purchases": "Purchases",
  "/roles": "Roles & Permission",
  "/notes": "Notes",
  "/subscribers": "Subscriber",
};
