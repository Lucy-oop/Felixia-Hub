"use client";

import { ArrowDownRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, Eye, Heart, ImageIcon, MessageCircle, Newspaper, Printer, Save, ThumbsUp, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { isVideo } from "@/components/PostPreview";
import { Button, CategoryChip, Empty, inputCls, PageHeader, Panel, PanelHeader, PlatformMark, Segmented } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useDB } from "@/lib/store";
import { STAT_FIELDS, type ContentCard, type Platform, type PostStats, type StatKey } from "@/lib/types";
import { addDays, can, cn, fmtDate, mondayOf, platformsOf, toISODate } from "@/lib/utils";

type Mode = "week" | "month";
type Pf = "all" | Platform;

const ICON: Record<StatKey, LucideIcon> = { interactions: Heart, views: Eye, viewers: Users, likes: ThumbsUp, comments: MessageCircle };
/** Tiles per platform filter. "All" mixes both: Interactions = Facebook interactions + TikTok likes + comments; Viewers = Facebook only. */
const TILES: Record<Pf, readonly StatKey[]> = { all: ["views", "interactions", "viewers"], facebook: STAT_FIELDS.facebook, tiktok: STAT_FIELDS.tiktok };
/** One number of a post on one platform. */
function stat(c: ContentCard, p: Platform, k: StatKey) {
  const v = c.stats[p];
  if (!v) return 0;
  return k === "interactions" && p === "tiktok" ? (v.likes ?? 0) + (v.comments ?? 0) : (v[k] ?? 0);
}

/** A period is a Monday (week mode) or the 1st of a month (month mode). */
function shift(d: Date, mode: Mode, n: number) {
  return mode === "week" ? addDays(d, 7 * n) : new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function startOf(d: Date, mode: Mode) {
  return mode === "week" ? mondayOf(d) : new Date(d.getFullYear(), d.getMonth(), 1);
}
/** Is a date (yyyy-mm-dd) inside the period that starts at p? */
function inPeriod(iso: string, p: Date, mode: Mode) {
  const from = toISODate(p);
  const to = toISODate(shift(p, mode, 1));
  return iso >= from && iso < to;
}

export default function PerformancePage() {
  const { db, role } = useDB();
  const { t, locale } = useT();
  const [mode, setMode] = useState<Mode>("week");
  const [pf, setPf] = useState<Pf>("all");
  const [picked, setMetric] = useState<StatKey>("views");
  const metric = TILES[pf].includes(picked) ? picked : "views";
  // numbers come from the posts marked Published in the Content Pipeline
  const posts = db.cards.filter((c) => c.stage === "published" && c.plannedDate).sort((x, y) => (x.plannedDate + x.plannedTime < y.plannedDate + y.plannedTime ? 1 : -1));
  // start on the latest period that has a published post (or today)
  const latest = posts[0]?.plannedDate;
  const [cursor, setCursor] = useState(() => (latest ? new Date(latest + "T00:00:00") : new Date()));

  if (!can.seeReports(role)) return <Empty>{t("err.noAccess")}</Empty>;

  const period = startOf(cursor, mode);
  const shown = (c: ContentCard) => platformsOf(c).filter((p) => pf === "all" || p === pf);
  const of = (p: Date) => posts.filter((c) => inPeriod(c.plannedDate, p, mode) && shown(c).length > 0);
  const sum = (p: Date, k: StatKey) => of(p).reduce((a, c) => a + shown(c).reduce((b, x) => b + stat(c, x, k), 0), 0);
  const has = (p: Date) => of(p).some((c) => shown(c).some((x) => c.stats[x]));
  const prev = shift(period, mode, -1);
  const n = (v: number) => v.toLocaleString(locale);
  const list = of(period);

  const label = (p: Date) =>
    mode === "week"
      ? `${p.toLocaleDateString(locale, { day: "numeric", month: "short" })} – ${addDays(p, 6).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}`
      : p.toLocaleDateString(locale, { month: "long", year: "numeric" });

  const trend = Array.from({ length: mode === "week" ? 8 : 6 }, (_, i) => shift(period, mode, i - (mode === "week" ? 7 : 5)));
  const max = Math.max(1, ...trend.map((p) => sum(p, metric)));

  const inq = db.inquiries.filter((q) => inPeriod(q.date, period, mode) && (pf === "all" || q.platform === pf));
  const inqPrev = db.inquiries.filter((q) => inPeriod(q.date, prev, mode) && (pf === "all" || q.platform === pf));
  const nApp = inq.filter((q) => q.kind === "application").length;
  const byJob = Object.entries(
    inq.reduce<Record<string, { i: number; a: number; h: number }>>((acc, q) => {
      const k = q.jobId ?? "";
      acc[k] ??= { i: 0, a: 0, h: 0 };
      acc[k][q.kind === "application" ? "a" : "i"]++;
      if (q.kind === "application" && (q.stage === "passed" || q.stage === "departed")) acc[k].h++;
      return acc;
    }, {}),
  )
    .sort((a, b) => b[1].i + b[1].a - (a[1].i + a[1].a))
    .slice(0, 5);
  const published = list.length;

  return (
    <div className="space-y-3">
      <PageHeader title={t("perf.title")} sub={t("perf.sub")}>
        <Button variant="secondary" className="print:hidden" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> {t("perf.print")}
        </Button>
      </PageHeader>

      {/* controls */}
      <div className="animate-rise flex flex-wrap items-center gap-2 print:hidden">
        <Segmented
          value={mode}
          onChange={(m) => {
            setMode(m);
            setCursor(startOf(cursor, m));
          }}
          options={[
            { id: "week", label: t("perf.week") },
            { id: "month", label: t("perf.month") },
          ]}
        />
        <div className="flex items-center rounded-full border border-line bg-surface shadow-raised">
          <button className="grid h-9 w-9 place-items-center text-ink-soft hover:text-ink" onClick={() => setCursor(shift(period, mode, -1))} aria-label="Previous">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-40 px-1 text-center text-sm font-medium">{label(period)}</span>
          <button className="grid h-9 w-9 place-items-center text-ink-soft hover:text-ink" onClick={() => setCursor(shift(period, mode, 1))} aria-label="Next">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1" />
        <Segmented
          value={pf}
          onChange={setPf}
          options={[
            { id: "all", label: t("inq.all") },
            { id: "facebook", label: "Facebook" },
            { id: "tiktok", label: "TikTok" },
          ]}
        />
      </div>

      {/* print heading */}
      <div className="hidden print:block">
        <h2 className="text-lg font-medium">
          {t("perf.report")} · {label(period)} · {pf === "all" ? "Facebook + TikTok" : pf === "facebook" ? "Facebook" : "TikTok"}
        </h2>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TILES[pf].map((k) => {
          const now = sum(period, k);
          const before = sum(prev, k);
          const diff = before ? Math.round(((now - before) / before) * 100) : null;
          const Icon = ICON[k];
          const active = metric === k;
          return (
            <button
              key={k}
              onClick={() => setMetric(k)}
              className={cn(
                "animate-rise rounded-[24px] border p-4 text-left transition-all",
                active ? "border-primary/30 bg-surface shadow-raised ring-4 ring-primary/10" : "border-edge bg-card shadow-card hover:bg-surface",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-ink-soft">{t(`perf.${k}`)}</span>
                <span className={cn("grid h-9 w-9 place-items-center rounded-full", active ? "bg-primary text-white shadow-blue" : "bg-chip/70 text-ink-soft")}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 text-[28px] leading-none font-medium tracking-tight text-ink">{has(period) ? n(now) : "—"}</div>
              <div className="mt-2 h-5 text-xs">
                {diff !== null && has(period) && (
                  <span className={cn("inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-medium", diff >= 0 ? "bg-green-50 text-green-700" : "bg-rose-50 text-rose-700")}>
                    {diff >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {Math.abs(diff)}% <span className="font-normal opacity-80">{mode === "week" ? t("perf.vsWeek") : t("perf.vsMonth")}</span>
                  </span>
                )}
              </div>
            </button>
          );
        })}
        <div className="animate-rise rounded-[24px] border border-edge bg-card p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-sm text-ink-soft">{t("perf.posts")}</span>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-chip/70 text-ink-soft">
              <Newspaper className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-[28px] leading-none font-medium tracking-tight text-ink">{n(published)}</div>
          <div className="mt-2 h-5 text-xs text-ink-mute">
            {of(prev).length > 0 && `${mode === "week" ? t("perf.vsWeek") : t("perf.vsMonth")}: ${n(of(prev).length)}`}
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {/* trend chart */}
        <Panel className="animate-rise lg:col-span-2">
          <PanelHeader title={`${t(`perf.${metric}`)} · ${mode === "week" ? t("perf.trendWeeks") : t("perf.trendMonths")}`} />
          {trend.every((p) => !has(p)) ? (
            <Empty>{t("perf.noData")}</Empty>
          ) : (
            <div className="flex h-56 items-end gap-2 sm:gap-3">
              {trend.map((p) => {
                const v = sum(p, metric);
                const cur = toISODate(p) === toISODate(period);
                return (
                  <button key={toISODate(p)} onClick={() => setCursor(p)} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${label(p)}: ${n(v)}`}>
                    <span className={cn("text-[11px] tabular-nums", cur ? "font-semibold text-ink" : "text-ink-mute opacity-0 group-hover:opacity-100")}>{n(v)}</span>
                    <span
                      className={cn("w-full max-w-12 rounded-t-xl rounded-b-md transition-all", cur ? "bg-primary shadow-blue" : "bg-primary/25 group-hover:bg-primary/45")}
                      style={{ height: `${Math.max(3, (v / max) * 100)}%` }}
                    />
                    <span className={cn("truncate text-[11px]", cur ? "font-medium text-ink" : "text-ink-mute")}>
                      {mode === "week" ? p.toLocaleDateString(locale, { day: "numeric", month: "numeric" }) : p.toLocaleDateString(locale, { month: "short" })}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>

        {/* inquiries */}
        <Panel className="animate-rise">
          <PanelHeader title={t("perf.inqTitle")} />
          <div className="grid grid-cols-3 gap-2">
            {[
              [t("inq.kind.inquiry"), inq.length - nApp, "bg-primary-soft/60 text-primary"],
              [t("inq.kind.application"), nApp, "bg-green-50 text-green-700"],
              [t("perf.posts"), published, "bg-chip/60 text-ink"],
            ].map(([l, v, cls]) => (
              <div key={l as string} className={cn("rounded-2xl p-3", cls as string)}>
                <div className="text-2xl font-medium">{v as number}</div>
                <div className="mt-0.5 text-[11px] leading-tight opacity-80">{l as string}</div>
              </div>
            ))}
          </div>
          {inqPrev.length > 0 && (
            <p className="mt-2 text-xs text-ink-mute">
              {mode === "week" ? t("perf.vsWeek") : t("perf.vsMonth")}: {inqPrev.length} → {inq.length}
            </p>
          )}
          <h3 className="mt-4 mb-2 flex items-center justify-between text-sm font-medium">
            {t("perf.topJobs")}
            <span className="flex gap-1 text-[10px] font-normal text-ink-mute">
              <span className="rounded-full bg-primary-soft px-1.5 text-primary">{t("inq.kind.inquiry")}</span>
              <span className="rounded-full bg-green-50 px-1.5 text-green-700">{t("inq.kind.application")}</span>
              <span className="rounded-full bg-ink px-1.5 text-white">{t("app.hired")}</span>
            </span>
          </h3>
          {byJob.length === 0 ? (
            <p className="text-sm text-ink-mute">{t("inq.empty")}</p>
          ) : (
            <ul className="space-y-1.5">
              {byJob.map(([id, c]) => (
                <li key={id} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-sm shadow-card">
                  <span className="min-w-0 flex-1 truncate">{db.jobs.find((j) => j.id === id)?.title ?? "—"}</span>
                  <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary">{c.i}</span>
                  <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-700" title={t("inq.kind.application")}>
                    {c.a}
                  </span>
                  <span className="rounded-full bg-ink px-2 py-0.5 text-xs text-white" title={t("app.hired")}>
                    {c.h}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* published posts of this period, with their numbers */}
      <Panel className="animate-rise">
        <PanelHeader title={t("perf.postList")} count={list.length} />
        {can.enterMetrics(role) && list.length > 0 && <p className="-mt-2 mb-4 text-sm text-ink-soft print:hidden">{t("perf.postListSub")}</p>}
        {list.length === 0 ? (
          <Empty>{t("perf.noPosts")}</Empty>
        ) : (
          <ul className="space-y-2">
            {list.map((c) => (
              <PostRow key={c.id + shown(c).join()} card={c} platforms={shown(c)} edit={can.enterMetrics(role)} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

type Draft = Partial<Record<Platform, Partial<Record<StatKey, string>>>>;
const toDraft = (s: PostStats, platforms: Platform[]): Draft =>
  Object.fromEntries(platforms.map((p) => [p, Object.fromEntries(STAT_FIELDS[p].map((k) => [k, s[p] ? String(s[p]![k] ?? 0) : ""]))])) as Draft;

/** One published post: the manager types Interactions / Views / Viewers per platform; the client only reads them. */
function PostRow({ card, platforms, edit }: { card: ContentCard; platforms: Platform[]; edit: boolean }) {
  const s = useDB();
  const { t, locale } = useT();
  const [vals, setVals] = useState<Draft>(() => toDraft(card.stats, platforms));
  const [state, setState] = useState<"" | "saving" | "saved" | "fail">("");
  // show the post the way people see it: its picture and the opening line of the caption (not the plan headline)
  const opening = (card.caption || card.tiktokCaption || card.title).split("\n").find((l) => l.trim())?.trim() ?? "";
  const thumb = card.graphicSrc || card.tiktokSrc;
  const stored = card.graphicSrc ? card.graphicUrl : card.tiktokMediaUrl;
  const video = !!thumb && isVideo(stored);
  const image = !!thumb && !video && (/\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(thumb) || stored.startsWith("sb:"));
  const dirty = JSON.stringify(vals) !== JSON.stringify(toDraft(card.stats, platforms));

  const save = async () => {
    // keep the numbers of a platform that is filtered out; an all-empty platform means "not entered"
    const next: PostStats = { ...card.stats };
    for (const p of platforms) {
      const v = vals[p]!;
      const keys: readonly StatKey[] = STAT_FIELDS[p];
      if (keys.every((k) => !v[k])) delete next[p];
      else next[p] = Object.fromEntries(keys.map((k) => [k, Number(v[k]) || 0]));
    }
    setState("saving");
    const ok = await s.savePostStats(card.id, next);
    setState(ok ? "saved" : "fail");
  };

  return (
    <li className="break-inside-avoid rounded-2xl border border-edge bg-surface p-3 shadow-card sm:p-4">
      <form
        className="flex flex-col gap-3 xl:flex-row xl:items-center"
        onSubmit={(e) => {
          e.preventDefault();
          if (dirty) save();
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {video ? (
            <video src={thumb} muted playsInline preload="metadata" className="h-16 w-16 shrink-0 rounded-xl bg-black object-cover ring-1 ring-line" />
          ) : image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-line" />
          ) : (
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-chip/60 text-ink-mute">
              <ImageIcon className="h-5 w-5" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 text-sm font-medium text-ink">{opening || "—"}</div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-mute">
              <span>{fmtDate(card.plannedDate, locale)}</span>
              <CategoryChip category={card.category} />
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2.5 md:flex-row md:gap-4">
          {platforms.map((p) => (
            <div key={p} className="flex items-end gap-2">
              <PlatformMark platform={p} className="mb-2 h-5 w-5 shrink-0 text-[10px]" />
              {STAT_FIELDS[p].map((k) => (
                <label key={k} className="block w-full min-w-0 md:w-24">
                  <span className="mb-1 block truncate text-[11px] text-ink-mute">{t(`perf.${k}`)}</span>
                  {edit ? (
                    <input
                      inputMode="numeric"
                      className={cn(inputCls, "tabular-nums")}
                      value={vals[p]?.[k] ?? ""}
                      placeholder="0"
                      aria-label={`${p === "facebook" ? "Facebook" : "TikTok"} ${t(`perf.${k}`)}`}
                      onChange={(e) => {
                        setState("");
                        setVals({ ...vals, [p]: { ...vals[p]!, [k]: e.target.value.replace(/\D/g, "").slice(0, 12) } });
                      }}
                    />
                  ) : (
                    <span className="block text-sm font-medium tabular-nums text-ink">{card.stats[p] ? (card.stats[p]![k] ?? 0).toLocaleString(locale) : "—"}</span>
                  )}
                </label>
              ))}
            </div>
          ))}
        </div>
        {edit && (
          <div className="flex items-center gap-2 xl:w-36 xl:justify-end print:hidden">
            {state === "saved" && !dirty ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700">
                <Check className="h-3.5 w-3.5" /> {t("perf.saved")}
              </span>
            ) : (
              <Button type="submit" size="sm" variant={dirty ? "primary" : "secondary"} disabled={!dirty || state === "saving"}>
                <Save className="h-3.5 w-3.5" /> {t("perf.save")}
              </Button>
            )}
          </div>
        )}
      </form>
      {state === "fail" && <p className="mt-2 text-xs text-rose-700">{t("perf.saveFail")}</p>}
      {!edit && platforms.every((p) => !card.stats[p]) && <p className="mt-2 text-xs text-ink-mute">{t("perf.noNumbers")}</p>}
    </li>
  );
}
