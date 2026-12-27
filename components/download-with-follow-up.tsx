"use client";

import { useState } from "react";
import { Download } from "lucide-react";

interface DownloadWithFollowUpProps {
  href: string;
  label: string;
  followUp?: { text: string; label: string; href: string };
}

/**
 * The download button of a blog article. The file comes as an attachment, so
 * the page stays; right after the click it shows one invitation.
 */
export function DownloadWithFollowUp({ href, label, followUp }: DownloadWithFollowUpProps) {
  const [started, setStarted] = useState(false);
  return (
    <div>
      <a href={href} rel="nofollow" className="btn btn-primary btn-sm mt-4 inline-flex items-center gap-2" onClick={() => setStarted(true)}>
        <Download className="h-4 w-4" aria-hidden="true" /> {label}
      </a>
      {started && followUp ? (
        <div role="status" className="mt-4 rounded-md border border-orange/30 bg-orange-tint p-4">
          <p className="text-[15px] font-semibold leading-6 text-ink">{followUp.text}</p>
          <a href={followUp.href} target="_blank" rel="noopener" className="btn btn-primary btn-sm mt-3 inline-flex">
            {followUp.label}
          </a>
        </div>
      ) : null}
    </div>
  );
}
