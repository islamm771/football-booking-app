import { runMaintenance } from "@/lib/maintenance";
import { timingSafeEqual } from "node:crypto";

export const dynamic = "force-dynamic";

function authorized(req: Request, secret: string) {
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * بيتنادى من جدولة بره (Vercel Cron بيبعت Authorization: Bearer CRON_SECRET تلقائيًا،
 * أو أي خدمة جدولة تبعت نفس الهيدر). من غير CRON_SECRET الـ endpoint مقفول.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json({ error: "CRON_SECRET is not configured" }, { status: 500 });
  }
  if (!authorized(req, secret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const r = await runMaintenance();
  return Response.json({
    ok: true,
    expired: r.expiredIds.length,
    completed: r.completed,
    hasMore: r.hasMore,
  });
}

export const POST = GET;
