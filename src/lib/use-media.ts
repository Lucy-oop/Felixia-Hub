"use client";

import { useEffect, useState } from "react";

/** true while the CSS media query matches (false on the server / first paint). */
export function useMedia(query: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(query);
    const update = () => setOn(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, [query]);
  return on;
}

/** Phone-sized screen (below Tailwind `md`). */
export const usePhone = () => useMedia("(max-width: 767.98px)");
