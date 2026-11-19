import "server-only";
import { logger } from "./logger";
import { Prisma } from "@/generated/prisma/client";

export type FieldErrors = Record<string, string[] | undefined>;

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: FieldErrors };

export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public field?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function toActionError(
  err: unknown,
  action: string,
): ActionResult<never> {
  if (err instanceof AppError) {
    logger.warn("action failed", { action, code: err.code });
    return err.field
      ? {
          ok: false,
          error: err.message,
          fieldErrors: { [err.field]: [err.message] },
        }
      : { ok: false, error: err.message };
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const messages: Record<string, string> = {
      P2000: "A value is too long.",
      P2002: "This already exists",
      P2003: "It is still linked  to other records",
      P2025: "Record not found",
    };

    const message = messages[err.code];
    if (message) {
      logger.warn("action failed", { action, code: err.code });
      return { ok: false, error: message };
    }
  }

  logger.error("action crashed", { action, err });
  return { ok: false, error: "Something went wrong. please try again." };
}
