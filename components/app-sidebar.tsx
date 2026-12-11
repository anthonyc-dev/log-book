"use client";

import { Calendar, Clock, Activity, Loader2 } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { SignOutButton } from "@/components/sign-out-button";
import { cn } from "@/lib/utils";
import Image from "next/image";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const navItems = [
  {
    title: "Daily Logbook",
    url: "/dashboard",
    icon: Calendar,
  },
  {
    title: "Overtime Logbook",
    url: "/dashboard/ot",
    icon: Clock,
  },
  {
    title: "Activity History",
    url: "/dashboard/activity",
    icon: Activity,
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { state, isMobile } = useSidebar();
  // Icon-only rail on desktop; the mobile sheet always shows full labels.
  const collapsed = state === "collapsed" && !isMobile;
  const user = session?.user;
  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : user?.email?.[0].toUpperCase() || "U";

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="p-4 group-data-[collapsible=icon]:px-2">
        <Link href="/dashboard" className="flex items-center gap-2.5 rounded-lg">
          <Image src="/logo.svg" alt="" width={32} height={32} className="shrink-0" />
          <span className="text-lg font-bold tracking-tight text-zinc-100 group-data-[collapsible=icon]:hidden">
            LogBook
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-zinc-500 text-xs uppercase tracking-wider font-semibold mt-4 mb-2 px-4">
            Workspace
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = pathname === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      render={<Link href={item.url} aria-current={isActive ? "page" : undefined} />}
                      isActive={isActive}
                      tooltip={item.title}
                      className={cn(
                        "h-10 transition-colors",
                        isActive
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-zinc-400 hover:bg-foreground/5 hover:text-zinc-100",
                      )}
                    >
                      <item.icon className="h-4 w-4" aria-hidden />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator className="bg-zinc-800/50" />

      <SidebarFooter className="p-4 group-data-[collapsible=icon]:px-2">
        {user ? (
          <div className="flex flex-col gap-3">
            <Tooltip>
            <TooltipTrigger
              render={<div />}
              className="flex items-center gap-3 rounded-2xl border border-border bg-card p-2.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0"
            >
              <div className="h-9 w-9 shrink-0 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground shadow-inner">
                {initials}
              </div>
              <div className="flex flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
                <span className="text-sm font-medium text-zinc-200 truncate">
                  {user.name || "User"}
                </span>
                <span className="text-xs text-zinc-500 truncate">
                  {user.email}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent side="right" hidden={!collapsed}>
              {user.name || user.email}
            </TooltipContent>
            </Tooltip>

            <SignOutButton collapsed={collapsed} />
          </div>
        ) : (
          <div className="flex items-center justify-center h-12">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
