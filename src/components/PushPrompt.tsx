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
const LAST_KEY = "felixia.push.last";

/** Avatar menu / More sheet (client): smooth on/off switch for phone notifications. */
export function PushMenuRow() {
  const { t } = useT();
  const { state, busy, enable, disable } = usePush(true);
  const [test, setTest] = useState<"" | "sending" | "ok" | "fail">("");
  // what the switch shows right now: moves the moment it's tapped, the real result catches up after
  const [want, setWant] = useState<boolean | null>(null);
  // last known state → the row shows instantly (no pop-in) while the phone is checked
  const [last, setLast] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const v = localStorage.getItem(LAST_KEY);
      if (v) setLast(v === "on");
    } catch {}
  }, []);
  useEffect(() => {
    if (state !== "on" && state !== "off") return;
    setLast(state === "on");
    try {
      localStorage.setItem(LAST_KEY, state);
    } catch {}
  }, [state]);

  if (state === "unsupported") return null;
  if (state === "loading" && last === null) return null;
  const real = state === "loading" ? !!last : state === "on";
  const on = want ?? real;
  const canSwitch = state === "on" || state === "off" || state === "loading";
  const working = busy || (want !== null && want !== real);

  const toggle = async () => {
    if (!canSwitch || busy || state === "loading") return;
    const next = !real;
    setWant(next);
    try {
      navigator.vibrate?.(8);
    } catch {}
    await (next ? enable() : disable());
    setWant(null); // the real state takes over (snaps back smoothly if it failed)
    if (!next) setTest("");
  };

  return (
    <div className="rounded-xl px-2 py-1">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-busy={working}
        aria-label={t("push.menu")}
        onClick={toggle}
        disabled={!canSwitch}
        className="flex w-full items-center gap-2.5 rounded-xl py-1.5 text-left text-sm select-none active:opacity-80"
      >
        <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors duration-300", on ? "bg-primary-soft text-primary" : "bg-frame text-ink-soft")}>
          {on ? <BellRing className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
        </span>
        <span className="flex-1 text-ink">{t("push.menu")}</span>
        {canSwitch && (
          <span
            aria-hidden
            className={cn(
              "relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-300 ease-out",
              on ? "bg-primary" : "bg-chip shadow-[inset_0_0_0_1px_var(--color-line)]",
            )}
          >
            <span
              className={cn(
                "absolute top-[3px] left-[3px] grid h-6 w-6 place-items-center rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transition-transform duration-300 [transition-timing-function:cubic-bezier(0.34,1.4,0.64,1)]",
                on && "translate-x-5",
              )}
            >
              {working ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
              ) : (
                <Check className={cn("h-3.5 w-3.5 text-primary transition-all duration-200", on ? "scale-100 opacity-100" : "scale-50 opacity-0")} strokeWidth={3} />
              )}
            </span>
          </span>
        )}
      </button>
      <div className={cn("grid transition-all duration-300 ease-out", real && !working ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
        <div className="overflow-hidden">
          <button
            type="button"
            disabled={test === "sending"}
            onClick={async () => {
              setTest("sending");
              setTest((await sendTest()) ? "ok" : "fail");
            }}
            className="mb-1 ml-[42px] text-xs font-medium text-primary hover:underline disabled:opacity-60"
          >
            {test === "ok" ? t("push.testSent") : test === "fail" ? t("push.testFailed") : t("push.test")}
          </button>
        </div>
      </div>
      {state === "install" && <p className="mt-1 ml-[42px] text-xs text-ink-mute">{t("push.installSteps")}</p>}
      {state === "denied" && <p className="mt-1 ml-[42px] text-xs text-ink-mute">{t("push.denied")}</p>}
    </div>
  );
}
