"use client";

import { Suspense, useEffect } from "react";
import { useParams, usePathname, useSearchParams } from "next/navigation";

/**
 * Loads Vercel Web Analytics (script served by Vercel at /_vercel/insights/script.js)
 * and sends a pageview on every route change. No npm dependency, no visitor
 * identifiers beyond what Vercel Web Analytics itself collects. Does nothing
 * outside Vercel deployments, where the script simply fails to load.
 */

type VaFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    va?: VaFn;
    vaq?: unknown[][];
    vam?: string;
  }
}

const SDK_NAME = "edulib";
const SDK_VERSION = "1";

function initQueue(): void {
  if (typeof window === "undefined" || window.va) return;
  window.vam = process.env.NODE_ENV === "development" ? "development" : "production";
  window.va = (...params: unknown[]) => {
    if (!window.vaq) window.vaq = [];
    window.vaq.push(params);
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function computeRoute(pathname: string, params: Record<string, string | string[]>): string {
  let result = pathname;
  try {
    for (const [key, value] of Object.entries(params)) {
      if (Array.isArray(value)) continue;
      const matcher = new RegExp(`/${escapeRegExp(value)}(?=[/?#]|$)`);
      if (matcher.test(result)) result = result.replace(matcher, `/[${key}]`);
    }
    for (const [key, value] of Object.entries(params)) {
      if (!Array.isArray(value)) continue;
      const matcher = new RegExp(`/${escapeRegExp(value.join("/"))}(?=[/?#]|$)`);
      if (matcher.test(result)) result = result.replace(matcher, `/[...${key}]`);
    }
  } catch {
    return pathname;
  }
  return result;
}

function injectScript(): void {
  if (typeof window === "undefined") return;
  initQueue();
  const development = process.env.NODE_ENV === "development";
  const src = development
    ? "https://va.vercel-scripts.com/v1/script.debug.js"
    : "/_vercel/insights/script.js";
  if (document.head.querySelector(`script[src*="${src}"]`)) return;
  const script = document.createElement("script");
  script.src = src;
  script.defer = true;
  script.dataset.sdkn = SDK_NAME;
  script.dataset.sdkv = SDK_VERSION;
  script.dataset.disableAutoTrack = "1";
  document.head.appendChild(script);
}

function AnalyticsTracker() {
  const params = useParams();
  const searchParams = useSearchParams();
  const pathname = usePathname() ?? "/";
  const finalParams: Record<string, string | string[]> =
    params && Object.keys(params).length
      ? (params as Record<string, string | string[]>)
      : Object.fromEntries(searchParams?.entries() ?? []);
  const route = computeRoute(pathname, finalParams);

  useEffect(() => {
    injectScript();
  }, []);

  useEffect(() => {
    initQueue();
    window.va?.("pageview", { route, path: pathname });
  }, [route, pathname]);

  return null;
}

export function VercelAnalytics() {
  return (
    <Suspense fallback={null}>
      <AnalyticsTracker />
    </Suspense>
  );
}
