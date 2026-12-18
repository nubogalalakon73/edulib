"use client";

import { useEffect } from "react";

export function SearchHistoryRecorder({ query }: { query: string }) {
  useEffect(() => {
    if (!query.trim()) return;
    fetch("/api/member/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: query.trim(), filters: {} }),
    }).catch(() => {});
  }, [query]);
  return null;
}