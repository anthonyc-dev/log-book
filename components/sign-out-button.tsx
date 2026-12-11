"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Loader2, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const triggerStyles = {
  // Full-width pill for the sidebar footer
  sidebar:
    "group flex h-10 w-full shrink-0 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:px-0 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-medium text-zinc-400 transition-all hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-400",
  // Icon-over-label tab for the mobile bottom bar
  nav: "flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium text-zinc-500 transition-colors hover:text-red-400",
};

/** Sign-out with a confirm step, so a stray tap can't end a running session view. */
export function SignOutButton({
  variant = "sidebar",
  collapsed = false,
}: {
  variant?: keyof typeof triggerStyles;
  /** Sidebar is an icon rail: hide the label and show it as a hover tooltip instead. */
  collapsed?: boolean;
}) {
  const [pending, setPending] = useState(false);

  return (
    <AlertDialog>
      <Tooltip>
        <TooltipTrigger
          render={<AlertDialogTrigger aria-label="Sign out" className={cn(triggerStyles[variant])} />}
        >
          <LogOut
            className={cn("h-4 w-4 transition-transform group-hover:translate-x-0.5", variant === "nav" && "h-5 w-5")}
            aria-hidden
          />
          <span className="group-data-[collapsible=icon]:hidden">Sign out</span>
        </TooltipTrigger>
        <TooltipContent side="right" hidden={!collapsed}>
          Sign out
        </TooltipContent>
      </Tooltip>
      <AlertDialogContent size="sm" className="rounded-[20px] border border-border">
        <AlertDialogHeader>
          <AlertDialogMedia className="rounded-full bg-red-500/10 text-red-400">
            <LogOut />
          </AlertDialogMedia>
          <AlertDialogTitle>Sign out of LogBook?</AlertDialogTitle>
          <AlertDialogDescription>
            Any session you clocked in keeps running. Sign back in anytime to time out.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-full">Stay</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending}
            onClick={() => {
              setPending(true);
              signOut({ callbackUrl: "/login" });
            }}
            className="rounded-full bg-red-500 text-white hover:bg-red-600"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign out
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
