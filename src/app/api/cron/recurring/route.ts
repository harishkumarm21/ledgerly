import { type NextRequest } from "next/server";
import { processDueRules } from "@/lib/recurring";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

// Called once a day by Vercel Cron (vercel.json). Vercel sends: Authorization: Bearer <CRON_SECRET>
export async function GET(request: NextRequest) {
  if (!env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    logger.warn("cron unauthorized");
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await processDueRules();
  return Response.json({ ok: true, ...result });
}
