"use client";

import { useEffect } from "react";

/** After sign-in, starts a download (a server route) with a full navigation. */
export function ContinueRedirect({ href }: { href: string }) {
  useEffect(() => {
    window.location.assign(href);
  }, [href]);
  return null;
}
