"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NavItem {
  label: string;
  href: string;
}

interface MobileNavMenuProps {
  items: readonly NavItem[];
}

export function MobileNavMenu({ items }: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
        aria-controls="mobile-primary-navigation"
        onClick={() => setOpen((prev) => !prev)}
        className="text-obsidian hover:bg-champagne"
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
      </Button>

      <AnimatePresence>
        {open ? (
          <motion.nav
            id="mobile-primary-navigation"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 top-full z-40 border-b border-sand bg-ivory/98 shadow-sm backdrop-blur-md"
          >
            <ul className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 sm:px-6">
              {items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-md px-3 py-2.5 text-sm font-medium tracking-wide text-obsidian transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li className="mt-2 border-t border-sand pt-3 text-xs tracking-widest text-taupe uppercase">
                Philippines · PHP (₱)
              </li>
            </ul>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
