"use client";

import { ChevronLeft, ChevronRight, Film, ImagePlus, Link2, Plus, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { SB, uploadFile } from "@/lib/store";
import { cn, shrinkImage, uid } from "@/lib/utils";
import { isImg } from "./CardTile";
import { isVideo } from "./PostPreview";
import { inputCls } from "./ui";

const MAX = 50 * 1024 * 1024;

/**
 * Picture / short video for a post: upload from the computer (up to 50 MB) or paste a link.
 * `value` is what is saved (a link, or "sb:<path>" for uploads); `src` is what can be shown.
 */
export default function MediaField({
  label,
  value,
  src,
  folder,
  onChange,
}: {
  label: string;
  value: string;
  src: string;
  folder: string;
  onChange: (value: string, src: string) => void;
}) {
  const { t } = useT();
  const input = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const uploaded = value.startsWith(SB);
  const video = isVideo(value) || isVideo(src);

  const upload = async (f?: File) => {
    if (!f) return;
    setErr("");
    if (!f.type.startsWith("image/") && !f.type.startsWith("video/")) return setErr(t("ideas.onlyImages"));
    if (f.size > MAX) return setErr(t("up.tooBig"));
    try {
      setPct(0);
      const isPic = f.type.startsWith("image/") && f.type !== "image/gif";
      const blob = isPic ? ((await shrinkImage(f, 2000)) as Blob) : f;
      const ext = isPic ? "jpg" : (f.name.split(".").pop() || "mp4").toLowerCase();
      const path = await uploadFile(blob, `${folder}/${uid()}.${ext}`, setPct);
      onChange(SB + path, URL.createObjectURL(f));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setPct(null);
    }
  };

  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-ink-soft">{label}</span>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          upload(e.dataTransfer.files[0]);
        }}
        className={cn("flex items-center gap-3 rounded-2xl border border-dashed p-2.5 transition", drag ? "border-primary bg-primary-soft/40" : "border-gray-300 bg-surface/60")}
      >
        {/* thumbnail */}
        <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-chip/60 text-ink-mute">
          {src && video ? (
            <video src={src} muted className="h-full w-full object-cover" />
          ) : src && (uploaded || isImg(src)) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" className="h-full w-full object-cover" />
          ) : src ? (
            <Link2 className="h-5 w-5" />
          ) : (
            <Film className="h-5 w-5" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          {pct !== null ? (
            <div>
              <div className="mb-1 text-xs text-ink-soft">
                {t("up.uploading")} {pct}%
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-chip">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => input.current?.click()}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-medium text-white shadow-blue hover:bg-blue-600"
              >
                <Upload className="h-3.5 w-3.5" /> {t("up.upload")}
              </button>
              <input
                className={inputCls + " h-9 py-1.5 text-xs"}
                placeholder={t("up.orLink")}
                value={uploaded ? t("up.uploaded") : value}
                readOnly={uploaded}
                onChange={(e) => onChange(e.target.value, e.target.value)}
              />
              {value && (
                <button type="button" onClick={() => onChange("", "")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-mute hover:bg-frame hover:text-ink" aria-label="Remove">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
          <p className="text-[11px] text-ink-mute">{err ? <span className="text-rose-600">{err}</span> : t("up.hint")}</p>
        </div>
        <input ref={input} type="file" accept="image/*,video/*" hidden onChange={(e) => (upload(e.target.files?.[0]), (e.target.value = ""))} />
      </div>
    </div>
  );
}

type Pending = { key: string; src: string; pct: number };

/**
 * Several pictures (or links) for one Facebook post, in post order. Upload many at once, add more one by one,
 * paste links, remove, and reorder (arrows, or drag a thumbnail). `values` are saved ("sb:<path>" for uploads),
 * `srcs` are what can be shown. Several pictures go out as one multi-photo Facebook post.
 */
export function MediaGallery({
  label,
  values,
  srcs,
  folder,
  onChange,
}: {
  label: string;
  values: string[];
  srcs: string[];
  folder: string;
  onChange: (values: string[], srcs: string[]) => void;
}) {
  const { t } = useT();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [err, setErr] = useState("");
  const [link, setLink] = useState("");
  const [fileDrag, setFileDrag] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  // uploads finish later: always add to the newest list, never the one from when the upload started
  const latest = useRef({ values, srcs, onChange });
  latest.current = { values, srcs, onChange };

  const commit = (v: string[], s: string[]) => {
    latest.current = { ...latest.current, values: v, srcs: s };
    latest.current.onChange(v, s);
  };
  const add = (v: string[], s: string[]) => commit([...latest.current.values, ...v], [...latest.current.srcs, ...s]);
  const removeAt = (i: number) => commit(values.filter((_, j) => j !== i), srcs.filter((_, j) => j !== i));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= values.length || from === to) return;
    const v = [...values];
    const s = [...srcs];
    v.splice(to, 0, ...v.splice(from, 1));
    s.splice(to, 0, ...s.splice(from, 1));
    commit(v, s);
  };

  const uploadAll = async (list: FileList | File[] | null | undefined) => {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    setErr("");
    const ok = files.filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    const fits = ok.filter((f) => f.size <= MAX);
    if (ok.length < files.length) setErr(t("ideas.onlyImages"));
    else if (fits.length < ok.length) setErr(t("up.tooBig"));
    const jobs = fits.map((f) => ({ f, key: uid(), src: URL.createObjectURL(f) }));
    setPending((p) => [...p, ...jobs.map(({ key, src }) => ({ key, src, pct: 0 }))]);
    // upload side by side; each one is added as soon as it is done, in the order chosen
    const done: (string | null)[] = jobs.map(() => null);
    let next = 0;
    const flush = () => {
      const v: string[] = [];
      const s: string[] = [];
      while (next < jobs.length && done[next] !== null) {
        if (done[next]) {
          v.push(done[next]!);
          s.push(jobs[next].src);
        }
        next++;
      }
      if (v.length) add(v, s);
    };
    await Promise.all(
      jobs.map(async ({ f, key }, i) => {
        try {
          const isPic = f.type.startsWith("image/") && f.type !== "image/gif";
          const blob = isPic ? ((await shrinkImage(f, 2000)) as Blob) : f;
          const ext = isPic ? "jpg" : (f.name.split(".").pop() || "mp4").toLowerCase();
          const path = await uploadFile(blob, `${folder}/${uid()}.${ext}`, (pct) =>
            setPending((p) => p.map((x) => (x.key === key ? { ...x, pct } : x))),
          );
          done[i] = SB + path;
        } catch (e) {
          done[i] = "";
          setErr(e instanceof Error ? e.message : String(e));
        } finally {
          setPending((p) => p.filter((x) => x.key !== key));
          flush();
        }
      }),
    );
  };

  const addLinks = () => {
    const have = new Set(latest.current.values);
    const links = link
      .split(/\s+/)
      .map((x) => x.trim())
      .filter((x) => x && !have.has(x) && have.add(x));
    if (links.length) add(links, links);
    setLink("");
  };

  const hasVideo = values.some((v, i) => isVideo(v) || isVideo(srcs[i] ?? ""));
  const empty = !values.length && !pending.length;

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="block text-xs font-medium text-ink-soft">{label}</span>
        {values.length > 1 && <span className="text-[11px] text-ink-mute">{t("up.multiPost", { n: values.length })}</span>}
      </div>
      <div
        onDragOver={(e) => {
          if (dragFrom !== null || !e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setFileDrag(true);
        }}
        onDragLeave={() => setFileDrag(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setFileDrag(false);
          uploadAll(e.dataTransfer.files);
        }}
        className={cn("space-y-2.5 rounded-2xl border border-dashed p-2.5 transition", fileDrag ? "border-primary bg-primary-soft/40" : "border-gray-300 bg-surface/60")}
      >
        {/* thumbnails, in post order */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {values.map((v, i) => {
            const src = srcs[i] ?? "";
            const video = isVideo(v) || isVideo(src);
            return (
              <div
                key={v + i}
                draggable={values.length > 1}
                onDragStart={(e) => {
                  setDragFrom(i);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => setDragFrom(null)}
                onDragOver={(e) => dragFrom !== null && e.preventDefault()}
                onDrop={(e) => {
                  if (dragFrom === null) return;
                  e.preventDefault();
                  e.stopPropagation();
                  move(dragFrom, i);
                  setDragFrom(null);
                }}
                className={cn(
                  "group relative aspect-square overflow-hidden rounded-xl bg-chip/60 text-ink-mute ring-1 ring-line",
                  values.length > 1 && "cursor-grab active:cursor-grabbing",
                  dragFrom === i && "opacity-40",
                )}
              >
                {src && video ? (
                  <video src={src} muted className="h-full w-full object-cover" />
                ) : src && (v.startsWith(SB) || isImg(src)) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" draggable={false} className="h-full w-full object-cover" />
                ) : (
                  <a href={src || v} target="_blank" rel="noreferrer" className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center hover:bg-frame">
                    <Link2 className="h-5 w-5" />
                    <span className="line-clamp-2 text-[10px] break-all">{hostOf(v)}</span>
                  </a>
                )}
                <span className="absolute top-1 left-1 grid h-5 min-w-5 place-items-center rounded-full bg-ink/70 px-1 text-[10px] font-medium text-white">{i + 1}</span>
                <button
                  type="button"
                  onClick={() => removeAt(i)}
                  className="absolute top-1 right-1 grid h-6 w-6 place-items-center rounded-full bg-white/90 text-ink shadow-raised hover:bg-white"
                  aria-label={t("up.remove")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                {values.length > 1 && (
                  <div className="absolute inset-x-1 bottom-1 flex justify-between">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => move(i, i - 1)}
                      className="grid h-6 w-6 place-items-center rounded-full bg-white/90 text-ink shadow-raised hover:bg-white disabled:invisible"
                      aria-label={t("up.moveLeft")}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={i === values.length - 1}
                      onClick={() => move(i, i + 1)}
                      className="grid h-6 w-6 place-items-center rounded-full bg-white/90 text-ink shadow-raised hover:bg-white disabled:invisible"
                      aria-label={t("up.moveRight")}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {pending.map((p) => (
            <div key={p.key} className="relative aspect-square overflow-hidden rounded-xl bg-chip/60 ring-1 ring-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt="" className="h-full w-full object-cover opacity-50" />
              <div className="absolute inset-x-2 bottom-2">
                <div className="mb-1 text-[10px] font-medium text-ink">{p.pct}%</div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/80">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${p.pct}%` }} />
                </div>
              </div>
            </div>
          ))}

          {/* add tile */}
          <button
            type="button"
            onClick={() => input.current?.click()}
            className={cn(
              "flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-gray-300 text-xs font-medium text-ink-soft transition hover:border-primary hover:bg-primary-soft/40 hover:text-primary",
              empty && "col-span-3 aspect-auto py-5 sm:col-span-4",
            )}
          >
            {empty ? <ImagePlus className="h-6 w-6" /> : <Plus className="h-5 w-5" />}
            {empty ? t("up.choose") : t("up.addMore")}
          </button>
        </div>

        {/* links (Google Drive or picture links) — several at once is fine */}
        <div className="flex gap-2">
          <input
            className={inputCls + " h-9 py-1.5 text-xs"}
            placeholder={t("up.linkPh")}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addLinks();
              }
            }}
          />
          <button
            type="button"
            disabled={!link.trim()}
            onClick={addLinks}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-medium text-white shadow-blue hover:bg-blue-600 disabled:opacity-40 disabled:shadow-none"
          >
            <Plus className="h-3.5 w-3.5" /> {t("up.addLink")}
          </button>
        </div>

        <p className="text-[11px] text-ink-mute">
          {err ? <span className="text-rose-600">{err}</span> : hasVideo && values.length > 1 ? <span className="text-amber-700">{t("up.videoMix")}</span> : t("up.multiHint")}
        </p>
        <input ref={input} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => (uploadAll(e.target.files), (e.target.value = ""))} />
      </div>
    </div>
  );
}

function hostOf(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
}
