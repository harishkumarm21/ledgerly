import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "./session";
import { Routes } from "../routes";

export async function getCurrentUser() {
  const session = await getSession();
  return session?.user ?? null;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect(Routes.login);
  return user;
}
