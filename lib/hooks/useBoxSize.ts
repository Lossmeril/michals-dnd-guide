"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * The size of an element's box, kept up to date; null until it's measured.
 * `shown` restarts it when the element appears (it isn't there on the first
 * render: the book opening, the sheet loading).
 */
export const useBoxSize = <T extends HTMLElement = HTMLDivElement>(shown: boolean) => {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown]);
  return [ref, size] as const;
};
