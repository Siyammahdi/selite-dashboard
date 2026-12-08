import { formatTaka } from "@/lib/format";
import type { AdminOrder, AdminProduct, DashboardState } from "@/lib/types";

export function isLowStock(product: AdminProduct) {
  return product.stock > 0 && product.stock <= (product.lowStockThreshold ?? 5);
}

export function orderStatusCounts(orders: AdminOrder[]) {
  const counts = {
    All: orders.length,
    "New Order": 0,
    "In Process": 0,
    Shipped: 0,
    Delivered: 0,
    Cancelled: 0,
    Return: 0,
  };
  for (const order of orders) counts[order.status] += 1;
  return counts;
}

export function overviewStats(state: DashboardState) {
  const revenue = state.orders
    .filter((o) => o.status !== "Cancelled" && o.status !== "Return")
    .reduce((sum, o) => sum + o.amount, 0);
  const delivered = state.orders.filter((o) => o.status === "Delivered").length;

  return [
    {
      label: "Total Revenue",
      value: formatTaka(revenue),
      hint: "all-time, excluding cancelled & returns",
      tone: "butter" as const,
    },
    {
      label: "Total Orders",
      value: String(state.orders.length),
      hint: "all-time total",
      tone: "lime" as const,
    },
    {
      label: "Total Products",
      value: String(state.products.length),
      hint: "active catalog models",
      tone: "aqua" as const,
    },
    {
      label: "Orders Delivered",
      value: String(delivered),
      hint: "completed fulfillments",
      tone: "lilac" as const,
    },
  ];
}

export function alertSummary(orders: AdminOrder[], products: AdminProduct[]) {
  const ready = orders.filter((o) => o.status === "Shipped").length;
  const awaiting = orders.filter((o) => o.status === "New Order" || o.status === "In Process").length;
  const lowStock = products.filter(isLowStock).length;
  return [
    {
      title: `${String(ready).padStart(2, "0")} Orders Ready to Ship`,
      description: "Orders packed and awaiting shipment",
      icon: "/icons/alert-ship.svg",
      href: "/orders?status=Shipped",
    },
    {
      title: `${String(awaiting).padStart(2, "0")} Orders Awaiting Processing`,
      description: "New orders require your attention",
      icon: "/icons/alert-process.svg",
      href: "/orders?status=New%20Order",
    },
    {
      title: `${String(lowStock).padStart(2, "0")} Products Low in Stock`,
      description: "Restock these products soon",
      icon: "/icons/alert-stock.svg",
      href: "/products?stock=low",
    },
  ];
}

export function topSelling(products: AdminProduct[], limit = 5) {
  return [...products]
    .filter((p) => p.unitsSold > 0)
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, limit);
}

export function financeTotals(state: DashboardState) {
  const revenue = state.orders
    .filter((o) => o.status !== "Cancelled" && o.status !== "Return")
    .reduce((sum, o) => sum + o.amount, 0);
  const expenses = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  const investments = state.investments.reduce((sum, i) => sum + i.amount, 0);
  return {
    revenue,
    expenses,
    investments,
    profit: revenue - expenses,
  };
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: current,
    totalPages,
    total: items.length,
  };
}
