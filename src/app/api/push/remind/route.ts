import { NextResponse } from "next/server";
import { adminClient, hasAdmin } from "@/lib/server";
import { clientIds, clientTodo, hasPush, sendPush } from "@/lib/push";

/**
 * Daily reminder to the client's phone — only when something is still waiting for her.
 * Called by Vercel Cron (vercel.json). Vercel sends "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasAdmin() || !hasPush()) return NextResponse.json({ ok: true, skipped: true });

  const sb = adminClient();
  const { posts, lines } = await clientTodo(sb);
  if (!posts && !lines) return NextResponse.json({ ok: true, nothing: true });

  const parts = [posts ? `ပို့စ် ${posts} ခု` : "", lines ? `ခေါင်းစဉ် ${lines} ခု` : ""].filter(Boolean).join("၊ ");
  const partsEn = [posts ? `${posts} post${posts > 1 ? "s" : ""}` : "", lines ? `${lines} headline${lines > 1 ? "s" : ""}` : ""].filter(Boolean).join(" + ");
  const sent = await sendPush(sb, await clientIds(sb), {
    title: "⏰ အတည်ပြုရန် ကျန်နေပါသေးတယ်",
    body: `${parts} စစ်ပေးရန် ကျန်ပါတယ် · ${partsEn} waiting for you`,
    url: posts ? "/confirm" : "/plan",
    tag: "daily-reminder",
    badge: posts + lines,
  });
  return NextResponse.json({ ok: true, sent });
}
