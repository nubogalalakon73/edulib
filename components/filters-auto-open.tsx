"use client";

import { useEffect } from "react";

/**
 * Filter panels are collapsed by default on small screens so results stay
 * close to the top. On desktop they open automatically; on mobile they stay
 * open after a filter has been applied so several filters can be combined.
 */
export function FiltersAutoOpen({ forceOpen = false }: { forceOpen?: boolean }) {
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const apply = () => {
      const shouldOpen = media.matches || forceOpen;
      document
        .querySelectorAll<HTMLDetailsElement>("details.filters-details")
        .forEach((details) => {
          details.open = shouldOpen;
        });
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [forceOpen]);

  return null;
}
