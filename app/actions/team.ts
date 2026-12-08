"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import type { TeamMember } from "@/lib/types";

export async function createTeamMember(member: TeamMember, password: string) {
  await requireOwner();
  const passwordHash = await bcrypt.hash(password, 10);
  await db.insert(schema.teamMembers).values({
    id: member.id,
    name: member.name,
    // Lowercased so login's case-insensitive lookup always matches what's stored.
    email: member.email.trim().toLowerCase(),
    phone: member.phone,
    passwordHash,
    access: member.access,
    active: member.active,
  });
}

export async function patchTeamMember(id: string, patch: Partial<TeamMember>, password?: string) {
  await requireOwner();
  const values: Record<string, unknown> = {};
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.email !== undefined) values.email = patch.email.trim().toLowerCase();
  if (patch.phone !== undefined) values.phone = patch.phone;
  if (patch.access !== undefined) values.access = patch.access;
  if (patch.active !== undefined) values.active = patch.active;
  if (password) values.passwordHash = await bcrypt.hash(password, 10);

  if (Object.keys(values).length > 0) {
    await db.update(schema.teamMembers).set(values).where(eq(schema.teamMembers.id, id));
  }
}

export async function removeTeamMember(id: string) {
  await requireOwner();
  await db.delete(schema.teamMembers).where(eq(schema.teamMembers.id, id));
}
