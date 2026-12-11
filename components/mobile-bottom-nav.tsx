"use client";

import { Calendar, Clock, Activity } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { cn } from "@/lib/utils";

const navItems = [
  { title: "Daily", url: "/dashboard", icon: Calendar },
  { title: "Overtime", url: "/dashboard/ot", icon: Clock },
  { title: "Activity", url: "/dashboard/activity", icon: Activity },
];

const itemClass =
  "flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors";

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="md:hidden fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/90 backdrop-blur-lg pb-safe"
    >
      <div className="flex h-16 items-center gap-1 px-2">
        {navItems.map((item) => {
          const isActive = pathname === item.url;
          return (
            <Link
              key={item.title}
              href={item.url}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                itemClass,
                isActive ? "bg-primary/10 text-primary" : "text-zinc-400 hover:text-zinc-100"
              )}
            >
              <item.icon className="h-5 w-5" aria-hidden />
              {item.title}
            </Link>
          );
        })}
        <SignOutButton variant="nav" />
      </div>
    </nav>
  );
}
