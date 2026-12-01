import { NextResponse } from "next/server";
import { adminClient, caller, hasAdmin } from "@/lib/server";
import { hasPush, sendPush } from "@/lib/push";

/** Sends a test notification to the caller's own phone(s). */
export async function POST(req: Request) {
  if (!hasAdmin() || !hasPush()) return NextResponse.json({ error: "Notifications are not set up on the server yet." }, { status: 503 });
  const me = await caller(req);
  if (!me) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const sent = await sendPush(adminClient(), [me.id], {
    title: "✅ Felixia Hub",
    body: "Notification ရောက်ပါပြီ · Notifications are working",
    url: "/",
    tag: "test",
  });
  return NextResponse.json({ ok: sent > 0, sent });
}
