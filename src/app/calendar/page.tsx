"use client";

import { Check, ChevronLeft, ChevronRight, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { usePhone } from "@/lib/use-media";
import { isImg } from "@/components/CardTile";
import PostingSheet from "@/components/PostingSheet";
import { isVideo } from "@/components/PostPreview";
import { Button, CategoryChip, Empty, Panel, PlacementMark, Segmented } from "@/components/ui";
import WeekTimeline, { startOfWeek } from "@/components/WeekTimeline";
import { useT } from "@/lib/i18n";
import { useDB } from "@/lib/store";
import type { ContentCard } from "@/lib/types";
import { addDays, can, cn, placementsOf, toISODate, visibleCards } from "@/lib/utils";

type View = "month" | "list";

/** Posting Calendar: only posts the client approved, and what is already published. */
export default function PostingCalendarPage() {
  const s = useDB();
  const { db, role } = s;
  const { t, locale } = useT();
  const [view, setView] = useState<View>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [open, setOpen] = useState<string | null>(null);
  const today = toISODate(new Date());
  const phone = usePhone();
  // phones open on the list (easier to read than a 7-column grid)
  useEffect(() => {
    if (phone) setView("list");
  }, [phone]);

  const cards = visibleCards(db.cards, role)
    .filter((c) => c.stage === "approved" || c.stage === "published")
    .sort((a, b) => (a.plannedDate + a.plannedTime).localeCompare(b.plannedDate + b.plannedTime));
  const todays = cards.filter((c) => c.plannedDate === today);
  const placesLeft = todays.reduce((n, c) => n + placementsOf(c).filter((p) => !c.posted[p]).length, 0);
  const late = cards.filter((c) => c.plannedDate < today && c.stage === "approved");

  const shift = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  const start = startOfWeek(new Date(cursor.getFullYear(), cursor.getMonth(), 1));
  let days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  if (days[35].getMonth() !== cursor.getMonth()) days = days.slice(0, 35);
  const weekdays = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(new Date()), i).toLocaleDateString(locale, { weekday: "short" }));

  return (
    <div className="space-y-3">
      {/* today strip */}
      {can.editCards(role) && (todays.length > 0 || late.length > 0) && (
        <Panel className="animate-rise flex flex-wrap items-center gap-3 border-green-200 bg-gradient-to-r from-green-50 to-card">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-green-500 text-white shadow">
            <Send className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-medium text-ink">{t("post.today", { n: todays.length, left: placesLeft })}</div>
            {late.length > 0 && <div className="text-sm text-rose-600">{t("post.late", { n: late.length })}</div>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[...late, ...todays].slice(0, 4).map((c) => (
              <Button key={c.id} size="sm" variant="secondary" onClick={() => setOpen(c.id)} className="max-w-56">
                <span className="truncate">{c.title}</span>
              </Button>
            ))}
          </div>
        </Panel>
      )}

      <Panel className="animate-rise">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] leading-tight font-medium tracking-tight sm:text-[28px]">{t("post.title")}</h1>
            <p className="mt-0.5 text-sm text-ink-soft">{t(can.editCards(role) ? "post.sub" : "post.subClient")}</p>
          </div>
          <Segmented
            value={view}
            onChange={setView}
            className="w-full sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none"
            options={[
              { id: "month", label: t("cal.month") },
              { id: "list", label: t("cal.list") },
            ]}
          />
        </div>

        {view === "month" ? (
          <>
            <div className="mb-3 flex items-center gap-2">
              <div className="flex flex-1 items-center justify-between rounded-full border border-line bg-surface shadow-raised sm:flex-none">
                <button className="grid h-10 w-10 place-items-center text-ink-soft hover:text-ink sm:h-9 sm:w-9" onClick={() => shift(-1)} aria-label="Previous">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-36 px-1 text-center text-sm font-medium">{cursor.toLocaleDateString(locale, { month: "long", year: "numeric" })}</span>
                <button className="grid h-10 w-10 place-items-center text-ink-soft hover:text-ink sm:h-9 sm:w-9" onClick={() => shift(1)} aria-label="Next">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <Button variant="secondary" size="sm" className="h-10 sm:h-9" onClick={() => setCursor(new Date())}>
                {t("cal.today")}
              </Button>
            </div>
            {phone ? (
              <MonthPhone cursor={cursor} cards={cards} onOpen={setOpen} />
            ) : (
            <div className="-mx-1 overflow-x-auto px-1">
              <div className="min-w-[640px]">
                <div className="mb-1.5 grid grid-cols-7 gap-1.5">
                  {weekdays.map((d, i) => (
                    <div key={d} className={cn("rounded-xl py-1.5 text-center text-[11px]", i >= 5 ? "bg-chip text-ink-soft" : "bg-surface text-ink-soft shadow-[inset_0_0_0_1px_var(--color-line)]")}>
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {days.map((d) => {
                    const iso = toISODate(d);
                    const list = cards.filter((c) => c.plannedDate === iso);
                    const weekend = d.getDay() === 0 || d.getDay() === 6;
                    return (
                      <div
                        key={iso}
                        className={cn(
                          "min-h-32 rounded-xl p-1.5",
                          weekend ? "stripes" : "bg-surface/80 shadow-[inset_0_0_0_1px_rgba(233,235,239,0.9)] dark:shadow-[inset_0_0_0_1px_var(--color-line)]",
                          d.getMonth() !== cursor.getMonth() && "opacity-40",
                          iso === today && "ring-2 ring-primary",
                        )}
                      >
                        <span className={cn("mb-1 grid h-6 w-6 place-items-center rounded-full text-xs", iso === today ? "bg-primary font-medium text-white" : "text-ink-soft")}>{d.getDate()}</span>
                        <div className="space-y-1">
                          {list.map((c) => (
                            <PostChip key={c.id} card={c} onOpen={() => setOpen(c.id)} />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            )}
          </>
        ) : (
          <ListView cards={cards.filter((c) => c.plannedDate >= toISODate(addDays(new Date(), -30)))} onOpen={setOpen} />
        )}

        {/* legend */}
        <div className={cn("mt-4 flex-wrap items-center gap-3 text-xs text-ink-soft", phone && view === "list" ? "hidden" : "flex")}>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border-2 border-green-500 bg-surface" /> {t("post.legendReady")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-ink" /> {t("post.legendLive")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="relative">
              <PlacementMark placement="fb_post" className="h-4 w-4" />
              <Check className="absolute -right-1 -bottom-1 h-2.5 w-2.5 rounded-full bg-green-500 text-white" strokeWidth={4} />
            </span>
            {t("post.legendPosted")}
          </span>
        </div>
      </Panel>

      {/* every planned post at a glance (all stages) — for the manager's planning */}
      {can.editCards(role) && (
        <Panel className="animate-rise">
          <h2 className="mb-3 text-sm font-medium text-ink">{t("post.allStages")}</h2>
          <WeekTimeline start={startOfWeek(new Date())} days={14} cards={visibleCards(db.cards, role)} canDrag onMove={s.setDate} />
        </Panel>
      )}

      {open && <PostingSheet id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** One post in the month grid: thumbnail, time, places (ticked when posted). */
function PostChip({ card, onOpen }: { card: ContentCard; onOpen: () => void }) {
  const live = card.stage === "published";
  const thumb = card.graphicSrc || card.tiktokSrc;
  const stored = card.graphicSrc ? card.graphicUrl : card.tiktokMediaUrl;
  return (
    <button
      onClick={onOpen}
      title={card.title}
      className={cn(
        "flex w-full items-center gap-1.5 rounded-lg p-1 text-left text-[11px] transition hover:-translate-y-px",
        live ? "bg-gradient-to-r from-[#1f2329] to-[#3f4652] text-white dark:from-[#3a3d44] dark:to-[#4a4e57]" : "border-2 border-green-500 bg-surface text-ink",
      )}
    >
      {thumb && !isVideo(stored) && (isImg(thumb) || stored.startsWith("sb:")) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumb} alt="" className="h-7 w-7 shrink-0 rounded-md object-cover" />
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {card.plannedTime} {card.title}
        </span>
        <span className="mt-0.5 flex gap-0.5">
          {placementsOf(card).map((p) => (
            <span key={p} className="relative">
              <PlacementMark placement={p} className={cn("h-3.5 w-3.5 text-[8px]", !card.posted[p] && "opacity-35 grayscale")} />
              {card.posted[p] && <Check className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full bg-green-500 text-white" strokeWidth={4} />}
            </span>
          ))}
        </span>
      </span>
    </button>
  );
}

function ListView({ cards, onOpen }: { cards: ContentCard[]; onOpen: (id: string) => void }) {
  const { t, locale } = useT();
  const today = toISODate(new Date());
  if (!cards.length) return <Empty>{t("post.empty")}</Empty>;
  const groups = cards.reduce<Record<string, ContentCard[]>>((acc, c) => ((acc[c.plannedDate] ??= []).push(c), acc), {});
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {Object.entries(groups).map(([date, list]) => (
        <div key={date}>
          <div className="mb-2 flex items-center gap-2">
            <span
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium",
                date === today ? "bg-primary text-white shadow-blue" : date < today ? "bg-chip text-ink-soft" : "bg-surface text-ink ring-1 ring-line",
              )}
            >
              {new Date(date + "T00:00:00").toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" })}
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>
          <div className="space-y-2">
            {list.map((c) => (
              <PostRow key={c.id} card={c} onOpen={() => onOpen(c.id)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** One post as a tappable card: picture, time, title, where it goes, live or ready. */
function PostRow({ card: c, onOpen }: { card: ContentCard; onOpen: () => void }) {
  const { t } = useT();
  const pls = placementsOf(c);
  const done = pls.filter((p) => c.posted[p]).length;
  const live = c.stage === "published";
  const thumb = c.graphicSrc || c.tiktokSrc;
  const stored = c.graphicSrc ? c.graphicUrl : c.tiktokMediaUrl;
  const showThumb = thumb && !isVideo(stored) && (isImg(thumb) || stored.startsWith("sb:"));
  return (
    <button
      onClick={onOpen}
      className="flex w-full items-start gap-3 rounded-2xl border border-edge bg-surface p-3 text-left shadow-card transition active:scale-[0.99] sm:hover:shadow-float"
    >
      {showThumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumb} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-frame">
          <PlacementMark placement={pls[0]} className="h-6 w-6" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-xs text-ink-soft">
          <span className="tabular-nums">{c.plannedTime}</span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
              live ? "bg-ink text-white" : "bg-green-50 text-green-700 ring-1 ring-green-200",
            )}
          >
            {live ? <Check className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-green-500" />}
            {live ? t("post.done") : t("post.ready")}
          </span>
        </span>
        <span className="mt-1 line-clamp-2 block text-sm leading-snug font-medium text-ink">{c.title}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <CategoryChip category={c.category} className="px-2 text-[11px]" />
          <span className="flex gap-1">
            {pls.map((p) => (
              <span key={p} className="relative">
                <PlacementMark placement={p} className={cn("h-5 w-5", !c.posted[p] && "opacity-35 grayscale")} />
                {c.posted[p] && <Check className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-green-500 text-white" strokeWidth={4} />}
              </span>
            ))}
          </span>
          <span className="ml-auto text-[11px] text-ink-mute tabular-nums">
            {done}/{pls.length}
          </span>
        </span>
      </span>
    </button>
  );
}

/** Phone month: dot calendar — tap a day to see its posts below. */
function MonthPhone({ cursor, cards, onOpen }: { cursor: Date; cards: ContentCard[]; onOpen: (id: string) => void }) {
  const { t, locale } = useT();
  const today = toISODate(new Date());
  const ym = toISODate(cursor).slice(0, 7);
  const [picked, setPicked] = useState(today);
  const day = picked.startsWith(ym) ? picked : today.startsWith(ym) ? today : `${ym}-01`;
  const start = startOfWeek(new Date(cursor.getFullYear(), cursor.getMonth(), 1));
  let days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  if (days[35].getMonth() !== cursor.getMonth()) days = days.slice(0, 35);
  const weekdays = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(new Date()), i).toLocaleDateString(locale, { weekday: "narrow" }));
  const list = cards.filter((c) => c.plannedDate === day);
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((w, i) => (
          <div key={i} className="py-1 text-[11px] text-ink-mute">
            {w}
          </div>
        ))}
        {days.map((d) => {
          const iso = toISODate(d);
          const here = cards.filter((c) => c.plannedDate === iso);
          const inMonth = d.getMonth() === cursor.getMonth();
          const on = iso === day;
          return (
            <button
              key={iso}
              disabled={!inMonth}
              onClick={() => setPicked(iso)}
              className={cn(
                "flex aspect-square flex-col items-center justify-center gap-1 rounded-xl text-sm transition active:scale-95",
                !inMonth && "opacity-0",
                on ? "bg-primary text-white shadow-blue" : iso === today ? "bg-primary-soft text-primary" : "bg-surface/80 text-ink",
              )}
            >
              <span className="leading-none tabular-nums">{d.getDate()}</span>
              <span className="flex h-1.5 gap-0.5">
                {here.slice(0, 3).map((c) => (
                  <span key={c.id} className={cn("h-1.5 w-1.5 rounded-full", on ? "bg-white" : c.stage === "published" ? "bg-ink" : "bg-green-500")} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-4">
        <h3 className="mb-1.5 px-1 text-sm font-medium text-ink">
          {new Date(day + "T00:00:00").toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "short" })}
        </h3>
        {list.length === 0 ? (
          <Empty>{t("post.noDay")}</Empty>
        ) : (
          <div className="space-y-2">
            {list.map((c) => (
              <PostRow key={c.id} card={c} onOpen={() => onOpen(c.id)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
