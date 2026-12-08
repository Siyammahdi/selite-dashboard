"use server";

import { eq } from "drizzle-orm";
import { requireAccess } from "@/lib/auth";
import { db, nextSequence } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import type { AdminOrder, OrderStatus } from "@/lib/types";

/** Shared with the storefront's own checkout (same id_sequences counter, same DB) so every order —
 * placed by a customer or created here — gets one gapless, collision-free SL-0001, SL-0002… id. */
async function nextOrderId() {
  const n = await nextSequence("order_id_seq");
  return `SL-${String(n).padStart(4, "0")}`;
}

export async function createOrder(order: AdminOrder) {
  await requireAccess("orders");
  const id = await nextOrderId();
  await db.transaction(async (tx) => {
    await tx.insert(schema.orders).values({
      id,
      createdAt: new Date(order.createdAt),
      customer: order.customer,
      phone: order.phone,
      email: order.email ?? null,
      address: order.address,
      zone: order.zone,
      category: order.category,
      amount: order.amount,
      courier: order.courier,
      channel: order.channel ?? null,
      status: order.status,
      paymentStatus: order.paymentStatus ?? null,
      paymentMethod: order.paymentMethod ?? null,
      notes: order.notes ?? null,
      subtotal: order.subtotal,
      deliveryCharge: order.deliveryCharge,
    });
    if (order.items.length > 0) {
      await tx.insert(schema.orderItems).values(
        order.items.map((item) => ({
          orderId: id,
          productId: item.id || null,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          image: item.image ?? null,
        })),
      );
    }
  });
  return id;
}

export async function setOrderStatus(id: string, status: OrderStatus) {
  await requireAccess("orders");
  await db.update(schema.orders).set({ status }).where(eq(schema.orders.id, id));
}

export async function patchOrder(id: string, patch: Partial<AdminOrder>) {
  await requireAccess("orders");
  const values: Record<string, unknown> = {};
  if (patch.customer !== undefined) values.customer = patch.customer;
  if (patch.phone !== undefined) values.phone = patch.phone;
  // Email is optional, so an edit that clears it sends `email: undefined` on purpose —
  // checked via `in` rather than `!== undefined` so that clear is actually persisted (null),
  // not silently skipped.
  if ("email" in patch) values.email = patch.email ?? null;
  if (patch.address !== undefined) values.address = patch.address;
  if (patch.zone !== undefined) values.zone = patch.zone;
  if (patch.category !== undefined) values.category = patch.category;
  if (patch.amount !== undefined) values.amount = patch.amount;
  if (patch.courier !== undefined) values.courier = patch.courier;
  if (patch.channel !== undefined) values.channel = patch.channel;
  if (patch.status !== undefined) values.status = patch.status;
  if (patch.paymentStatus !== undefined) values.paymentStatus = patch.paymentStatus;
  if (patch.paymentMethod !== undefined) values.paymentMethod = patch.paymentMethod;
  if (patch.notes !== undefined) values.notes = patch.notes;
  if (patch.subtotal !== undefined) values.subtotal = patch.subtotal;
  if (patch.deliveryCharge !== undefined) values.deliveryCharge = patch.deliveryCharge;

  await db.transaction(async (tx) => {
    if (Object.keys(values).length > 0) {
      await tx.update(schema.orders).set(values).where(eq(schema.orders.id, id));
    }
    if (patch.items !== undefined) {
      await tx.delete(schema.orderItems).where(eq(schema.orderItems.orderId, id));
      if (patch.items.length > 0) {
        await tx.insert(schema.orderItems).values(
          patch.items.map((item) => ({
            orderId: id,
            productId: item.id || null,
            name: item.name,
            price: item.price,
            quantity: item.quantity,
            image: item.image ?? null,
          })),
        );
      }
    }
  });
}

export async function removeOrder(id: string) {
  await requireAccess("orders");
  await db.delete(schema.orders).where(eq(schema.orders.id, id));
}
