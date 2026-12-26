"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import type { Dictionary } from "@/lib/dictionaries";
import type { Locale } from "@/lib/types";

interface SiteHeaderProps {
  locale: Locale;
  labels: Pick<Dictionary["nav"], "works" | "authors" | "sources" | "institutions" | "repositories" | "theses" | "blog" | "about" | "signIn" | "menu" | "close" | "home">;
}

interface NavItem {
  key: "works" | "authors" | "sources" | "institutions" | "repositories" | "theses" | "blog" | "about";
  href: string;
}

const NAV_ITEMS: NavItem[] = [
  { key: "works", href: "/search?type=works" },
  { key: "authors", href: "/search?type=authors" },
  { key: "sources", href: "/search?type=sources" },
  { key: "institutions", href: "/search?type=institutions" },
  { key: "repositories", href: "/repositories" },
  { key: "theses", href: "/skripsi" },
  { key: "blog", href: "/blog" },
  { key: "about", href: "/about" },
];

function HeaderInner({ locale, labels }: SiteHeaderProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [member, setMember] = useState<{ name: string } | null>(null);
  const category = searchParams.get("type") ?? "works";

  useEffect(() => {
    let active = true;
    fetch("/api/member/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.ok && data.member) {
          setMember({ name: data.member.name || data.member.email });
        } else {
          setMember(null);
        }
      })
      .catch(() => {
        if (active) setMember(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const timer = window.setTimeout(() => setOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname, searchParams]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function isActive(item: NavItem): boolean {
    if (item.key === "repositories") {
      return (
        pathname === "/repositories" ||
        pathname.startsWith("/repositories/") ||
        (pathname === "/search" && category === "repositories")
      );
    }
    if (item.key === "theses") {
      return ["/skripsi", "/tesis", "/disertasi"].some((path) => pathname === path || pathname.startsWith(`${path}/`));
    }
    if (item.key === "about") return pathname === "/about";
    if (item.key === "blog") return pathname === "/blog" || pathname.startsWith("/blog/");
    if (item.key === "works") {
      return pathname === "/search" && category === "works";
    }
    return (
      pathname === "/search" &&
      (category === item.key || (item.key === "sources" && category === "sources"))
    );
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="container-edu flex h-16 items-center justify-between gap-3 lg:grid lg:grid-cols-[auto_1fr_auto] lg:gap-6">
        <Logo locale={locale} className="justify-self-start" />

        <nav aria-label="Primary" className="hidden justify-center lg:flex">
          <ul className="flex items-center gap-6 xl:gap-8">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item);
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative inline-block py-2 text-[13.5px] font-medium leading-none transition-colors ${
                      active
                        ? "text-orange-hover after:absolute after:inset-x-0 after:-bottom-[5px] after:h-0.5 after:bg-orange"
                        : "text-charcoal hover:text-orange-hover"
                    }`}
                  >
                    {labels[item.key]}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center justify-end gap-3 justify-self-end sm:gap-4">
          <LanguageSwitcher locale={locale} />
          {member ? (
            <div className="hidden items-center gap-2 lg:flex">
              <span className="text-xs text-muted">{member.name}</span>
              <Link href="/member" className="btn btn-outline btn-sm">
                Ruang Riset
              </Link>
            </div>
          ) : (
            <Link href="/signin" className="btn btn-outline btn-sm hidden lg:inline-flex">
              {labels.signIn}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? labels.close : labels.menu}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line text-ink transition-colors hover:border-orange hover:text-orange-hover lg:hidden"
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="mobile-navigation"
          className="absolute inset-x-0 top-full max-h-[calc(100vh-4rem)] overflow-y-auto border-b border-line bg-white shadow-lift lg:hidden"
        >
          <nav aria-label="Mobile" className="container-edu py-4">
            <ul className="divide-y divide-line">
              {NAV_ITEMS.map((item) => {
                const active = isActive(item);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center justify-between py-3.5 text-[15px] font-medium ${
                        active ? "text-orange-hover" : "text-charcoal"
                      }`}
                    >
                      <span>{labels[item.key]}</span>
                      {active ? <span className="h-1.5 w-1.5 rounded-full bg-orange" aria-hidden="true" /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 lg:hidden">
              {member ? (
                <Link href="/member" className="btn btn-dark btn-md flex-1">
                  Ruang Riset
                </Link>
              ) : (
                <Link href="/signin" className="btn btn-dark btn-md flex-1">
                  {labels.signIn}
                </Link>
              )}
              <LanguageSwitcher locale={locale} />
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function SiteHeader(props: SiteHeaderProps) {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-40 border-b border-line bg-white">
          <div className="container-edu flex h-16 items-center justify-between">
            <Logo locale={props.locale} />
            <span className="text-xs text-muted">EDULIB</span>
          </div>
        </header>
      }
    >
      <HeaderInner {...props} />
    </Suspense>
  );
}
