"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Shows a self-contained infographic page (same origin, under /infografis)
 * in full. The frame grows to the page's own height, so readers scroll the
 * article rather than a box inside it.
 */
export function BlogInfographic({ src, title }: { src: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(1600);

  const measure = useCallback(() => {
    const doc = frame.current?.contentDocument;
    if (!doc?.body) return;
    // The body's own height, not the frame's viewport, so the frame never keeps blank space.
    const next = Math.ceil(doc.body.getBoundingClientRect().height);
    if (next > 0) setHeight(next);
  }, []);

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    let observer: ResizeObserver | undefined;
    const onLoad = () => {
      measure();
      const doc = node.contentDocument;
      if (doc?.body && typeof ResizeObserver !== "undefined") {
        observer?.disconnect();
        observer = new ResizeObserver(measure);
        observer.observe(doc.body);
      }
    };
    node.addEventListener("load", onLoad);
    if (node.contentDocument?.readyState === "complete") onLoad();
    window.addEventListener("resize", measure);
    return () => {
      node.removeEventListener("load", onLoad);
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [measure]);

  return (
    <figure className="-mx-4 sm:mx-0">
      <iframe
        ref={frame}
        src={src}
        title={title}
        loading="lazy"
        style={{ height }}
        className="block w-full overflow-hidden border-0 sm:rounded-2xl sm:border sm:border-line sm:shadow-sm"
        scrolling="no"
      />
      <figcaption className="mt-2 px-4 text-xs text-muted sm:px-0">
        {title}.{" "}
        <a href={src} target="_blank" rel="noopener" className="text-link">Buka infografis di halaman penuh</a>
      </figcaption>
    </figure>
  );
}
