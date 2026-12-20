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
  title?: string;
  authors?: string;
  year?: number | null;
  url?: string | null;
  abstract?: string;
  doi?: string | null;
  sourceId?: string;
  sourceName?: string;
  /** Show only the bookmark icon; the label stays available as tooltip and aria-label. */
  iconOnly?: boolean;
}

export function SaveButton({ workId, labels, size = "sm", title, authors, year, url, abstract, doi, sourceId, sourceName, iconOnly = false }: SaveButtonProps) {
  const [saved, setSaved] = useState(false);
  const [isMember, setIsMember] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/member/me");
        const data = await res.json();
        if (cancelled) return;
        if (data.ok) {
          setIsMember(true);
          const list = await fetch("/api/member/saved").then((r) => r.json());
          if (cancelled) return;
          if (list.ok) {
            const found = (list.items as { workKey: string }[]).some((i) => i.workKey === workId);
            setSaved(found);
          }
        } else {
          setIsMember(false);
          setSaved(readLibrary().includes(workId));
        }
      } catch {
        if (cancelled) return;
        setIsMember(false);
        setSaved(readLibrary().includes(workId));
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [workId]);

  // guest sync
  useEffect(() => {
    if (isMember) return;
    function sync() {
      setSaved(readLibrary().includes(workId));
    }
    window.addEventListener(LIBRARY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LIBRARY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [isMember, workId]);

  async function toggle() {
    if (isMember) {
      if (saved) {
        await fetch("/api/member/saved", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workKey: workId }),
        });
        setSaved(false);
      } else {
        await fetch("/api/member/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workKey: workId,
            title: title ?? workId,
            authors: authors ?? "",
            year: year ?? null,
            url: url ?? (doi ? `https://doi.org/${doi}` : null),
            metadata: {
              abstract: abstract ?? undefined,
              doi: doi ?? undefined,
              sourceId: sourceId ?? undefined,
              sourceName: sourceName ?? undefined,
            },
          }),
        });
        setSaved(true);
      }
    } else {
      const current = readLibrary();
      const next = current.includes(workId)
        ? current.filter((id) => id !== workId)
        : [...current, workId];
      try {
        window.localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      setSaved(next.includes(workId));
      window.dispatchEvent(new Event(LIBRARY_EVENT));
    }
  }

  const sizeClass = iconOnly ? "h-9 w-9 px-0" : size === "md" ? "btn-md" : "btn-sm";

  if (!ready) {
    return (
      <button
        type="button"
        className={`btn ${sizeClass} btn-outline`}
        disabled
        aria-label={labels.save}
        title={labels.save}
      >
        <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
        {iconOnly ? null : <span>{labels.save}</span>}
      </button>
    );
  }

  const label = saved ? labels.remove : labels.save;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={iconOnly ? label : undefined}
      title={label}
      className={`btn ${sizeClass} ${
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
      {iconOnly ? null : <span>{saved ? labels.saved : labels.save}</span>}
    </button>
  );
}
