"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EnvelopeSimple, House, UsersThree, type Icon } from "@phosphor-icons/react";

const LINKS: { href: string; label: string; icon: Icon }[] = [
  { href: "/admin", label: "Home", icon: House },
  { href: "/admin/emails", label: "Emails", icon: EnvelopeSimple },
  { href: "/admin/roster", label: "Roster", icon: UsersThree },
];

/** A tab bar at the thumb on phones, a slim rail on wider screens. */
export default function AdminNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin"
      className="glass fixed z-20 inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] rounded-3xl p-1.5 md:inset-x-auto md:inset-y-4 md:left-[max(1rem,env(safe-area-inset-left))] md:w-20 md:p-2"
    >
      <Image
        src="/images/brand/cub.png"
        alt=""
        width={48}
        height={48}
        className="hidden md:block mx-auto mt-2 mb-6"
      />
      <ul className="flex gap-1.5 md:flex-col">
        {LINKS.map(({ href, label, icon: NavIcon }) => {
          const active =
            href === "/admin"
              ? pathname === href
              : pathname.startsWith(href) ||
                (href === "/admin/emails" && pathname.startsWith("/admin/templates"));
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                // Loaded ahead so the tap is instant. Not Emails: its drafts change as he types.
                prefetch={href !== "/admin/emails" || null}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-[1.1rem] text-xs font-semibold transition-colors md:min-h-16 ${
                  active ? "bg-sun text-night" : "text-chalk/75 hover:bg-white/10 hover:text-chalk"
                }`}
              >
                <NavIcon size={24} weight={active ? "fill" : "regular"} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
