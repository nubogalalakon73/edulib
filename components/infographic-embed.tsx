"use client";

import { useEffect, useRef } from "react";

/**
 * Shows an infographic's own markup on the page itself, in a shadow root so
 * its styles and the site's never mix. The server sends it as a declarative
 * shadow root; after a client-side navigation the browser leaves that
 * template inert, so it is attached here. The infographic's menu links and
 * checklist counter, which ran as scripts on its standalone page, are wired
 * up here too.
 */
export function InfographicEmbed({ html, label }: { html: string; label: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let root = node.shadowRoot;
    if (!root) {
      const template = node.querySelector("template");
      if (!template) return;
      root = node.attachShadow({ mode: "open" });
      root.appendChild(template.content.cloneNode(true));
      template.remove();
    }
    const shadow = root;

    const onClick = (event: Event) => {
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
      const id = link?.getAttribute("href")?.slice(1);
      const target = id ? shadow.getElementById(id) : null;
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const onChange = () => {
      const boxes = shadow.querySelectorAll<HTMLInputElement>('#checklistItems input[type="checkbox"]');
      const done = Array.from(boxes).filter(box => box.checked).length;
      const progress = shadow.getElementById("progressText");
      if (progress) progress.textContent = `${done} / ${boxes.length} selesai`;
    };
    shadow.addEventListener("click", onClick);
    shadow.addEventListener("change", onChange);
    return () => {
      shadow.removeEventListener("click", onClick);
      shadow.removeEventListener("change", onChange);
    };
  }, []);

  return (
    <div
      ref={host}
      role="region"
      aria-label={label}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: `<template shadowrootmode="open">${html}</template>` }}
    />
  );
}
