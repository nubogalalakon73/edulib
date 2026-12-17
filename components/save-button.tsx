"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import type { Dictionary } from "@/lib/dictionaries";

const LIBRARY_KEY = "edulib_library_v1";
const LIBRARY_EVENT = "edulib-library-change";

function readLibrary(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LIBRARY_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

interface SaveButtonProps {
  workId: string;
  labels: Pick<Dictionary["workCard"], "save" | "saved" | "remove">;
  size?: "sm" | "md";
}

export function SaveButton({ workId, labels, size = "sm" }: SaveButtonProps) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    function sync() {
      setSaved(readLibrary().includes(workId));
    }
    sync();
    window.addEventListener(LIBRARY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LIBRARY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [workId]);

  function toggle() {
    const current = readLibrary();
    const next = current.includes(workId)
      ? current.filter((id) => id !== workId)
      : [...current, workId];
    try {
      window.localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
    } catch {
      // Storage can be unavailable in private modes; the pressed state still updates.
    }
    setSaved(next.includes(workId));
    window.dispatchEvent(new Event(LIBRARY_EVENT));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      title={saved ? labels.remove : labels.save}
      className={`btn btn-sm ${size === "md" ? "btn-md" : ""} ${
        saved
          ? "border border-orange bg-orange-tint text-ink hover:border-orange-hover"
          : "btn-outline"
      }`}
    >
      {saved ? (
        <BookmarkCheck className="h-3.5 w-3.5 text-orange-hover" aria-hidden="true" />
      ) : (
        <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{saved ? labels.saved : labels.save}</span>
    </button>
  );
}
