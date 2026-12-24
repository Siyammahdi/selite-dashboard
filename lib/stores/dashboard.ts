"use client";

import * as categoryActions from "@/app/actions/categories";
import * as financeActions from "@/app/actions/finance";
import * as noteActions from "@/app/actions/notes";
import * as orderActions from "@/app/actions/orders";
import * as productActions from "@/app/actions/products";
import * as purchaseActions from "@/app/actions/purchases";
import * as subscriberActions from "@/app/actions/subscribers";
import * as teamActions from "@/app/actions/team";
import { createStore } from "@/lib/stores/create-store";
import { pushToast } from "@/lib/stores/ui";
import {
  SHARED_VARIANT_FIELDS,
  type AdminOrder,
  type AdminProduct,
  type DashboardState,
  type Expense,
  type Investment,
  type Note,
  type OrderStatus,
  type ProductCategory,
  type Purchase,
  type TeamMember,
} from "@/lib/types";

const EMPTY_STATE: DashboardState = {
  products: [],
  categories: [],
  orders: [],
  expenses: [],
  expenseCategories: [],
  investments: [],
  investCategories: [],
  purchases: [],
  notes: [],
  teamMembers: [],
  subscribers: [],
};

export const dashboardStore = createStore<DashboardState>(EMPTY_STATE);

/** Applies a fresh server-fetched snapshot. Runs once per dashboard route visit. */
export function hydrateDashboard(state: DashboardState) {
  dashboardStore.set(state);
}

export function useDashboard() {
  return dashboardStore.useValue();
}

/** Runs a DB write in the background; reverts the optimistic update and toasts on failure. */
function sync(action: () => Promise<unknown>, revert: () => void) {
  action().catch((err) => {
    console.error(err);
    revert();
    pushToast("Couldn't save that change — please try again", "error");
  });
}

/** Applies a product patch optimistically, mirroring every color variant's own copy of
 * whichever fields are shared (price, category, …) — the server does the same propagation, this
 * just keeps the grouped list from flashing a stale value on a sibling row until the next fetch. */
function applyProductPatch(products: AdminProduct[], id: number, patch: Partial<AdminProduct>) {
  const target = products.find((p) => p.id === id);
  const sharedPatch: Partial<AdminProduct> = {};
  for (const field of SHARED_VARIANT_FIELDS) {
    if (field in patch) (sharedPatch as Record<string, unknown>)[field] = patch[field];
  }
  return products.map((p) => {
    if (p.id === id) return { ...p, ...patch };
    if (target?.variantGroup && p.variantGroup === target.variantGroup && Object.keys(sharedPatch).length > 0) {
      return { ...p, ...sharedPatch };
    }
    return p;
  });
}

export function setProductActive(id: number, active: boolean) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, products: applyProductPatch(s.products, id, { active }) }));
  sync(() => productActions.patchProduct(id, { active }), () => dashboardStore.set(prev));
}

export function updateProduct(id: number, patch: Partial<AdminProduct>) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, products: applyProductPatch(s.products, id, patch) }));
  sync(() => productActions.patchProduct(id, patch), () => dashboardStore.set(prev));
}

export function deleteProduct(id: number) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, products: s.products.filter((p) => p.id !== id) }));
  sync(() => productActions.removeProduct(id), () => dashboardStore.set(prev));
}

export async function saveProductGroup(
  items: { existingId: number | null; product: AdminProduct }[],
  deleteIds: number[],
): Promise<boolean> {
  const prev = dashboardStore.get();
  const deleteSet = new Set(deleteIds);
  const updateMap = new Map(items.filter((i) => i.existingId != null).map((i) => [i.existingId!, i.product]));
  const additions = items.filter((i) => i.existingId == null).map((i) => i.product);

  dashboardStore.set((s) => ({
    ...s,
    products: [
      ...additions,
      ...s.products
        .filter((p) => !deleteSet.has(p.id))
        .map((p) => updateMap.get(p.id) ?? p),
    ],
  }));

  try {
    const savedRows = await productActions.saveProductGroup(items, deleteIds);
    if (savedRows.length > 0) {
      const savedMap = new Map(savedRows.map((c) => [c.matchId, c]));
      dashboardStore.set((s) => ({
        ...s,
        products: s.products.map((p) => {
          const saved = savedMap.get(p.id);
          return saved
            ? {
                ...p,
                id: saved.realId,
                slug: saved.slug,
                variantGroup: saved.variantGroup,
                image: saved.image,
                images: saved.images,
                reviews: saved.reviews,
              }
            : p;
        }),
      }));
    }
    return true;
  } catch (err) {
    console.error(err);
    dashboardStore.set(prev);
    pushToast("Couldn't save that change — please try again", "error");
    return false;
  }
}

export function addProduct(product: AdminProduct) {
  const prev = dashboardStore.get();
  const tempId = product.id;
  dashboardStore.set((s) => ({ ...s, products: [product, ...s.products] }));
  productActions
    .createProduct(product)
    .then((realId) => {
      dashboardStore.set((s) => ({
        ...s,
        products: s.products.map((p) => (p.id === tempId ? { ...p, id: realId } : p)),
      }));
    })
    .catch((err) => {
      console.error(err);
      dashboardStore.set(prev);
      pushToast("Couldn't save that change — please try again", "error");
    });
}

export function updateOrderStatus(id: string, status: OrderStatus) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) }));
  sync(() => orderActions.setOrderStatus(id, status), () => dashboardStore.set(prev));
}

export function addOrder(order: AdminOrder) {
  const prev = dashboardStore.get();
  const tempId = order.id;
  dashboardStore.set((s) => ({ ...s, orders: [order, ...s.orders] }));
  orderActions
    .createOrder(order)
    .then((realId) => {
      dashboardStore.set((s) => ({
        ...s,
        orders: s.orders.map((o) => (o.id === tempId ? { ...o, id: realId } : o)),
      }));
    })
    .catch((err) => {
      console.error(err);
      dashboardStore.set(prev);
      pushToast("Couldn't save that change — please try again", "error");
    });
}

export function updateOrder(id: string, patch: Partial<AdminOrder>) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) }));
  sync(() => orderActions.patchOrder(id, patch), () => dashboardStore.set(prev));
}

export function deleteOrder(id: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, orders: s.orders.filter((o) => o.id !== id) }));
  sync(() => orderActions.removeOrder(id), () => dashboardStore.set(prev));
}

export function addCategory(category: ProductCategory) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, categories: [category, ...s.categories] }));
  sync(() => categoryActions.createCategory(category), () => dashboardStore.set(prev));
}

export function updateCategory(slug: string, patch: Partial<ProductCategory>) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({
    ...s,
    categories: s.categories.map((c) => (c.slug === slug ? { ...c, ...patch } : c)),
    products:
      patch.name && patch.name !== s.categories.find((c) => c.slug === slug)?.name
        ? s.products.map((p) => (p.category === slug ? { ...p, categoryLabel: patch.name! } : p))
        : s.products,
  }));
  sync(() => categoryActions.patchCategory(slug, patch), () => dashboardStore.set(prev));
}

export function deleteCategory(slug: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, categories: s.categories.filter((c) => c.slug !== slug) }));
  sync(() => categoryActions.removeCategory(slug), () => dashboardStore.set(prev));
}

export function addExpense(expense: Expense) {
  const prev = dashboardStore.get();
  const tempId = expense.id;
  dashboardStore.set((s) => ({ ...s, expenses: [expense, ...s.expenses] }));
  financeActions
    .createExpense(expense)
    .then((realId) => {
      dashboardStore.set((s) => ({
        ...s,
        expenses: s.expenses.map((e) => (e.id === tempId ? { ...e, id: realId } : e)),
      }));
    })
    .catch((err) => {
      console.error(err);
      dashboardStore.set(prev);
      pushToast("Couldn't save that change — please try again", "error");
    });
}

export function updateExpense(id: string, patch: Partial<Expense>) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, expenses: s.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
  sync(() => financeActions.patchExpense(id, patch), () => dashboardStore.set(prev));
}

export function deleteExpense(id: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== id) }));
  sync(() => financeActions.removeExpense(id), () => dashboardStore.set(prev));
}

export function addInvestment(investment: Investment) {
  const prev = dashboardStore.get();
  const tempId = investment.id;
  dashboardStore.set((s) => ({ ...s, investments: [investment, ...s.investments] }));
  financeActions
    .createInvestment(investment)
    .then((realId) => {
      dashboardStore.set((s) => ({
        ...s,
        investments: s.investments.map((i) => (i.id === tempId ? { ...i, id: realId } : i)),
      }));
    })
    .catch((err) => {
      console.error(err);
      dashboardStore.set(prev);
      pushToast("Couldn't save that change — please try again", "error");
    });
}

export function updateInvestment(id: string, patch: Partial<Investment>) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({
    ...s,
    investments: s.investments.map((i) => (i.id === id ? { ...i, ...patch } : i)),
  }));
  sync(() => financeActions.patchInvestment(id, patch), () => dashboardStore.set(prev));
}

export function deleteInvestment(id: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, investments: s.investments.filter((i) => i.id !== id) }));
  sync(() => financeActions.removeInvestment(id), () => dashboardStore.set(prev));
}

export function addExpenseCategory(name: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) =>
    s.expenseCategories.some((c) => c.toLowerCase() === name.toLowerCase())
      ? s
      : { ...s, expenseCategories: [...s.expenseCategories, name] },
  );
  sync(() => financeActions.createExpenseCategory(name), () => dashboardStore.set(prev));
}

export function addInvestCategory(name: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) =>
    s.investCategories.some((c) => c.toLowerCase() === name.toLowerCase())
      ? s
      : { ...s, investCategories: [...s.investCategories, name] },
  );
  sync(() => financeActions.createInvestCategory(name), () => dashboardStore.set(prev));
}

export function addPurchase(purchase: Purchase) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, purchases: [purchase, ...s.purchases] }));
  sync(() => purchaseActions.createPurchase(purchase), () => dashboardStore.set(prev));
}

export function updatePurchase(id: string, patch: Partial<Purchase>) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({
    ...s,
    purchases: s.purchases.map((p) => (p.id === id ? { ...p, ...patch } : p)),
  }));
  sync(() => purchaseActions.patchPurchase(id, patch), () => dashboardStore.set(prev));
}

export function deletePurchase(id: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, purchases: s.purchases.filter((p) => p.id !== id) }));
  sync(() => purchaseActions.removePurchase(id), () => dashboardStore.set(prev));
}

export function addNote(note: Note) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, notes: [note, ...s.notes] }));
  sync(() => noteActions.createNote(note), () => dashboardStore.set(prev));
}

export function updateNote(id: string, patch: Partial<Note>) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));
  sync(() => noteActions.patchNote(id, patch), () => dashboardStore.set(prev));
}

export function toggleNotePin(id: string) {
  const prev = dashboardStore.get();
  const next = prev.notes.find((n) => n.id === id);
  dashboardStore.set((s) => ({
    ...s,
    notes: s.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
  }));
  sync(() => noteActions.patchNote(id, { pinned: !next?.pinned }), () => dashboardStore.set(prev));
}

export function deleteNote(id: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }));
  sync(() => noteActions.removeNote(id), () => dashboardStore.set(prev));
}

export function addTeamMember(member: TeamMember, password: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, teamMembers: [member, ...s.teamMembers] }));
  sync(() => teamActions.createTeamMember(member, password), () => dashboardStore.set(prev));
}

export function updateTeamMember(id: string, patch: Partial<TeamMember>, password?: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({
    ...s,
    teamMembers: s.teamMembers.map((m) => (m.id === id ? { ...m, ...patch } : m)),
  }));
  sync(() => teamActions.patchTeamMember(id, patch, password), () => dashboardStore.set(prev));
}

export function deleteTeamMember(id: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, teamMembers: s.teamMembers.filter((m) => m.id !== id) }));
  sync(() => teamActions.removeTeamMember(id), () => dashboardStore.set(prev));
}

export function setSubscriberActive(email: string, active: boolean) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({
    ...s,
    subscribers: s.subscribers.map((sub) => (sub.email === email ? { ...sub, active } : sub)),
  }));
  sync(() => subscriberActions.setSubscriberActive(email, active), () => dashboardStore.set(prev));
}

export function deleteSubscriber(email: string) {
  const prev = dashboardStore.get();
  dashboardStore.set((s) => ({ ...s, subscribers: s.subscribers.filter((sub) => sub.email !== email) }));
  sync(() => subscriberActions.removeSubscriber(email), () => dashboardStore.set(prev));
}
