"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyLogin } from "@/lib/auth";
import { AUTH_COOKIE, signSession } from "@/lib/session";

export type LoginState = {
  error?: string;
};

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const sub = await verifyLogin(email, password);
  if (!sub) {
    return { error: "Invalid email or password." };
  }

  const jar = await cookies();
  jar.set(AUTH_COOKIE, signSession({ sub }), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });

  redirect("/");
}

export async function logoutAction() {
  const jar = await cookies();
  jar.delete(AUTH_COOKIE);
  redirect("/login");
}
