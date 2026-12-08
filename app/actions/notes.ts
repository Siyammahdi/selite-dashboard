"use server";

import { eq } from "drizzle-orm";
import { requireAccess } from "@/lib/auth";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import type { Note } from "@/lib/types";

export async function createNote(note: Note) {
  await requireAccess("notes");
  await db.insert(schema.notes).values({
    id: note.id,
    title: note.title,
    body: note.body,
    createdAt: new Date(note.createdAt),
    pinned: note.pinned,
  });
}

export async function patchNote(id: string, patch: Partial<Note>) {
  await requireAccess("notes");
  const values: Record<string, unknown> = {};
  if (patch.title !== undefined) values.title = patch.title;
  if (patch.body !== undefined) values.body = patch.body;
  if (patch.pinned !== undefined) values.pinned = patch.pinned;
  if (Object.keys(values).length > 0) {
    await db.update(schema.notes).set(values).where(eq(schema.notes.id, id));
  }
}

export async function removeNote(id: string) {
  await requireAccess("notes");
  await db.delete(schema.notes).where(eq(schema.notes.id, id));
}
