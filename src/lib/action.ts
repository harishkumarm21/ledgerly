import "server-only";
import { ActionResult, toActionError } from "./errors";
import { z } from "zod";
import { logger } from "./logger";
import { unstable_rethrow } from "next/navigation";

export type FormState<T = void> =
  | (ActionResult<T> & {
      values?: Record<string, string>;
    })
  | null;

type Options<S extends z.ZodType, T> = {
  name: string;
  schema: S;
  handler: (input: z.output<S>) => Promise<T>;
};

function safeValues(raw: Record<string, FormDataEntryValue>) {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value == "string" && !key.toLowerCase().includes("password")) {
      values[key] = value;
    }
  }
  return values;
}

export function createAction<S extends z.ZodType, T>({
  name,
  schema,
  handler,
}: Options<S, T>) {
  return async (
    _prev: FormState<T>,
    formData: FormData,
  ): Promise<FormState<T>> => {
    const start = Date.now();
    const raw = Object.fromEntries(formData);

    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      logger.debug("validation failed", { action: name });
      return {
        ok: false,
        error: "Please fix the highlighted fields",
        fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<
          string,
          string[]
        >,
        values: safeValues(raw),
      };
    }

    try {
      const data = await handler(parsed.data);
      logger.info("action ok", {
        action: name,
        durationMs: Date.now() - start,
      });

      return { ok: true, data };
    } catch (err) {
      try {
        // redirect()/notFound() → rethrown here...
        unstable_rethrow(err);
      } catch (navigation) {
        // ...so if we get here, the action SUCCEEDED and is navigating away
        logger.info("action ok", {
          action: name,
          durationMs: Date.now() - start,
          redirect: true,
        });
        throw navigation; // hand it back to Next.js
      }
      return { ...toActionError(err, name), values: safeValues(raw) };
    }
  };
}
