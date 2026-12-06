import { Prisma } from "@/generated/prisma/client";

// P2002 unique · P2003 foreign key · P2025 not found
export function isPrismaError(err: unknown, code: string) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;
}
