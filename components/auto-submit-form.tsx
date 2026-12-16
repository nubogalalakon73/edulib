"use client";

import type { FormEvent, ReactNode } from "react";

interface AutoSubmitFormProps {
  action: string;
  hidden?: Record<string, string | undefined>;
  children: ReactNode;
  className?: string;
  submitOnChange?: boolean;
}

/**
 * A plain GET form. Checkbox and radio changes submit immediately so filters
 * work without client-side state, and every filter combination has a shareable
 * URL that also works without JavaScript when the user presses Apply.
 */
export function AutoSubmitForm({
  action,
  hidden = {},
  children,
  className,
  submitOnChange = true,
}: AutoSubmitFormProps) {
  function handleChange(event: FormEvent<HTMLFormElement>) {
    if (!submitOnChange) return;
    const target = event.target;
    if (
      target instanceof HTMLInputElement &&
      (target.type === "checkbox" || target.type === "radio")
    ) {
      event.currentTarget.requestSubmit();
    }
  }

  return (
    <form action={action} method="get" onChange={handleChange} className={className}>
      {Object.entries(hidden).map(([key, value]) =>
        value ? <input key={key} type="hidden" name={key} value={value} /> : null,
      )}
      {children}
    </form>
  );
}
