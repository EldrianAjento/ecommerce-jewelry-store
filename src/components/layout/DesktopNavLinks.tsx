"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";

export interface PrimaryNavItem {
  label: string;
  href: string;
}

export function isNavHrefActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DesktopNavLinks({
  items,
}: {
  items: readonly PrimaryNavItem[];
}) {
  const pathname = usePathname() ?? "/";

  return (
    <nav
      aria-label="Primary navigation"
      className="hidden min-w-0 flex-1 items-center justify-center gap-2.5 whitespace-nowrap xl:flex min-[1366px]:gap-3.5 min-[1440px]:gap-5 2xl:gap-7"
    >
      {items.map((item) => {
        const isActive = isNavHrefActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`relative inline-flex items-center gap-1 rounded-sm px-1 py-2 text-[12px] font-medium tracking-[0.06em] uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold min-[1366px]:px-1.5 min-[1366px]:text-[12.5px] min-[1440px]:text-[13.5px] 2xl:px-2 2xl:text-[14.5px] ${
              isActive
                ? "text-obsidian after:absolute after:right-1 after:bottom-0.5 after:left-1 after:h-[1.5px] after:bg-gold-deep"
                : "text-obsidian/80 hover:text-obsidian"
            }`}
          >
            {item.href === "/try-on" ? (
              <Sparkles
                className="size-3.5 shrink-0 text-gold-deep"
                aria-hidden="true"
              />
            ) : null}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
