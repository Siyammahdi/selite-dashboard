"use server";

import { eq } from "drizzle-orm";
import { requireAccess } from "@/lib/auth";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";

export async function setSubscriberActive(email: string, active: boolean) {
  await requireAccess("subscribers");
  await db.update(schema.newsletterSubscribers).set({ active }).where(eq(schema.newsletterSubscribers.email, email));
}

export async function removeSubscriber(email: string) {
  await requireAccess("subscribers");
  await db.delete(schema.newsletterSubscribers).where(eq(schema.newsletterSubscribers.email, email));
}
