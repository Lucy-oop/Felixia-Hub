import { NextResponse } from "next/server";
import { adminClient, caller, hasAdmin } from "@/lib/server";
import { hasPush } from "@/lib/push";

/**
 * Save / remove this phone's notification subscription.
 * POST { endpoint, keys: { p256dh, auth } } · DELETE { endpoint }
 */
export async function POST(req: Request) {
  if (!hasAdmin() || !hasPush()) return NextResponse.json({ error: "Notifications are not set up on the server yet." }, { status: 503 });
  const me = await caller(req);
  if (!me) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!body.endpoint?.startsWith("https://") || !body.keys?.p256dh || !body.keys?.auth)
    return NextResponse.json({ error: "Bad subscription" }, { status: 400 });

  const { error } = await adminClient()
    .from("push_subscriptions")
    .upsert(
      { user_id: me.id, endpoint: body.endpoint, p256dh: body.keys.p256dh, auth: body.keys.auth, user_agent: req.headers.get("user-agent")?.slice(0, 300) ?? null },
      { onConflict: "endpoint" },
    );
  if (error) return NextResponse.json({ error: error.code === "42P01" ? "err.schema" : error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!hasAdmin()) return NextResponse.json({ ok: true });
  const me = await caller(req);
  if (!me) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { endpoint } = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (endpoint) await adminClient().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", me.id);
  return NextResponse.json({ ok: true });
}
