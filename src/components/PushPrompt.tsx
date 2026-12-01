"use client";

import { BellOff, BellRing, Check, Share, SquarePlus } from "lucide-react";
import { useEffect, useState } from "react";

async function sendTest() {
  const { data } = await supabase.auth.getSession();
  const r = await fetch("/api/push/test", { method: "POST", headers: { Authorization: `Bearer ${data.session?.access_token}` } });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean };
  return !!j.ok;
}
import { useT } from "@/lib/i18n";
import { usePush } from "@/lib/push-client";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { Button } from "./ui";

const LATER_KEY = "felixia.push.later";
const LATER_DAYS = 3;

/** Client Today page: friendly card asking to turn on phone reminders. Hides once on (or "Later" for 3 days). */
export function PushCard() {
  const { t } = useT();
  const { state, busy, error, enable } = usePush(true);
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      const at = Number(localStorage.getItem(LATER_KEY) || 0);
      setHidden(Date.now() - at < LATER_DAYS * 864e5);
    } catch {
      setHidden(false);
    }
  }, []);
  if (hidden || state === "loading" || state === "on" || state === "unsupported") return null;
  const later = () => {
    try {
      localStorage.setItem(LATER_KEY, String(Date.now()));
    } catch {}
    setHidden(true);
  };

  return (
    <section className="animate-rise relative overflow-hidden rounded-[24px] border border-edge bg-card p-4 shadow-card sm:p-5">
      <span className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-primary/10 blur-2xl" />
      <div className="relative flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-white shadow-blue">
          <BellRing className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-medium text-ink">{state === "install" ? t("push.installTitle") : t("push.title")}</h2>
          <p className="mt-0.5 text-sm text-ink-soft">{state === "install" ? t("push.installSteps") : state === "denied" ? t("push.denied") : t("push.sub")}</p>
          {state === "install" && (
            <div className="mt-3 flex items-center gap-2 text-xs text-ink-soft">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 ring-1 ring-line">
                <Share className="h-3.5 w-3.5 text-primary" /> Share
              </span>
              →
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 ring-1 ring-line">
                <SquarePlus className="h-3.5 w-3.5 text-primary" /> Add to Home Screen
              </span>
            </div>
          )}
          {error && <p className="mt-2 text-xs text-rose-600">{error === "err.schema" ? t("err.schemaClient") : t("push.failed", { e: error })}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {state === "off" && (
              <Button className="h-11 px-5" disabled={busy} onClick={enable}>
                <BellRing className="h-4 w-4" /> {t("push.turnOn")}
              </Button>
            )}
            <Button variant="ghost" className="h-11" onClick={later}>
              {t("push.later")}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Avatar menu row (client): on/off switch for phone notifications. */
export function PushMenuRow() {
  const { t } = useT();
  const { state, busy, enable, disable } = usePush(true);
  const [test, setTest] = useState<"" | "ok" | "fail">("");
  if (state === "loading" || state === "unsupported") return null;
  const on = state === "on";
  return (
    <div className="rounded-xl px-2 py-2">
      <div className="flex items-center gap-2 text-sm">
        {on ? <BellRing className="h-4 w-4 text-primary" /> : <BellOff className="h-4 w-4 text-ink-soft" />}
        <span className="flex-1 text-ink">{t("push.menu")}</span>
        {(state === "on" || state === "off") && (
          <button
            role="switch"
            aria-checked={on}
            aria-label={t("push.menu")}
            disabled={busy}
            onClick={() => (on ? disable() : enable())}
            className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50", on ? "bg-primary" : "bg-chip")}
          >
            <span className={cn("absolute top-0.5 left-0.5 grid h-5 w-5 place-items-center rounded-full bg-white shadow transition-transform", on && "translate-x-5")}>
              {on && <Check className="h-3 w-3 text-primary" />}
            </span>
          </button>
        )}
      </div>
      {on && (
        <button
          onClick={async () => setTest((await sendTest()) ? "ok" : "fail")}
          className="mt-1 ml-6 text-xs font-medium text-primary hover:underline"
        >
          {test === "ok" ? t("push.testSent") : test === "fail" ? t("push.testFailed") : t("push.test")}
        </button>
      )}
      {state === "install" && <p className="mt-1 text-xs text-ink-mute">{t("push.installSteps")}</p>}
      {state === "denied" && <p className="mt-1 text-xs text-ink-mute">{t("push.denied")}</p>}
    </div>
  );
}
