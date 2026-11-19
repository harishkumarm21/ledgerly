"use server";
import { deleteSession } from "@/lib/auth/session";
import { logger } from "@/lib/logger";
import { Routes } from "@/lib/routes";
import { redirect } from "next/navigation";

export async function logout() {
  await deleteSession();
  logger.info("logout ok");
  redirect(Routes.login);
}
