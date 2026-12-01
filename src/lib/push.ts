import "server-only";
import webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Phone notifications (Web Push). Only the client gets them — the manager asked for none. */

export const hasPush = () => !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

let ready = false;
function setup() {
  if (ready) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@example.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  ready = true;
}

export type PushMessage = {
  title: string;
  body: string;
  /** Path inside the app to open on tap, e.g. "/confirm". */
  url: string;
  /** Same tag = the newer notification replaces the older one (no pile-up). */
  tag?: string;
  /** Number on the app icon (where the phone supports it). */
  badge?: number;
};

/** Sends to every phone of these users. Dead subscriptions (uninstalled / turned off) are removed. */
export async function sendPush(sb: SupabaseClient, userIds: string[], msg: PushMessage) {
  if (!hasPush() || !userIds.length) return 0;
  setup();
  const { data: subs } = await sb.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", userIds);
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(msg),
          { TTL: 60 * 60 * 24, urgency: "high", topic: msg.tag?.slice(0, 32).replace(/[^A-Za-z0-9_-]/g, "") || undefined },
        );
        sent++;
        await sb.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).eq("id", s.id);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sb.from("push_subscriptions").delete().eq("id", s.id);
      }
    }),
  );
  return sent;
}

/** What the client still has to check: posts in review + plan lines sent to her. */
export async function clientTodo(sb: SupabaseClient) {
  const [{ count: posts }, { count: lines }] = await Promise.all([
    sb.from("content_cards").select("id", { count: "exact", head: true }).eq("review", "review"),
    sb.from("content_cards").select("id", { count: "exact", head: true }).eq("plan_status", "sent"),
  ]);
  return { posts: posts ?? 0, lines: lines ?? 0 };
}

/** Client user ids. */
export async function clientIds(sb: SupabaseClient) {
  const { data } = await sb.from("profiles").select("id").eq("role", "client");
  return (data ?? []).map((p) => p.id as string);
}
