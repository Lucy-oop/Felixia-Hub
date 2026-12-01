"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import type { Placement } from "@/lib/types";
import { toISODate } from "@/lib/utils";
import PlacementPicker from "./PlacementPicker";
import { Button, Field, inputCls } from "./ui";

/** Step before the editor: name the post, choose where it goes, and when. */
export default function NewPostDialog({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (p: { title: string; placements: Placement[]; plannedDate: string; plannedTime: string }) => void;
}) {
  const { t } = useT();
  const [title, setTitle] = useState("");
  const [placements, setPlacements] = useState<Placement[]>(["fb_post"]);
  const [date, setDate] = useState(toISODate(new Date()));
  const [time, setTime] = useState("19:00");

  return (
    <div className="animate-fade fixed inset-0 z-50 flex items-end justify-center overflow-y-auto overscroll-contain bg-ink/25 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        className="animate-dialog max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-[28px] border border-edge bg-frame p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-float sm:max-h-none sm:rounded-[28px] sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          onCreate({ title: title.trim() || t("np.untitled"), placements, plannedDate: date, plannedTime: time });
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-medium tracking-tight">{t("np.title")}</h2>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink-soft shadow-raised" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <Field label={t("f.title")}>
          <input autoFocus className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("np.titlePh")} />
        </Field>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-ink-soft">{t("np.where")}</span>
          <PlacementPicker value={placements} onChange={setPlacements} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("f.postDate")}>
            <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={t("f.time")}>
            <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t("btn.cancel")}
          </Button>
          <Button type="submit">{t("np.create")}</Button>
        </div>
      </form>
    </div>
  );
}
