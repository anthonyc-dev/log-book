"use client";

import { Trash2 } from "lucide-react";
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

interface DeleteRecordDialogProps {
  /** Record date (YYYY-MM-DD) shown so the user knows which entry goes. */
  date?: string;
  disabled?: boolean;
  onConfirm: () => void;
}

/** Delete button for a single entry, confirmed in a dialog instead of window.confirm. */
export function DeleteRecordDialog({ date, disabled, onConfirm }: DeleteRecordDialogProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        disabled={disabled}
        className="inline-flex h-9 items-center gap-2 rounded-full bg-red-500/10 px-4 text-sm font-medium text-red-400 transition-colors hover:bg-red-500 hover:text-white disabled:pointer-events-none disabled:opacity-50"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
        Delete
      </AlertDialogTrigger>
      <AlertDialogContent size="sm" className="rounded-[20px] border border-border">
        <AlertDialogHeader>
          <AlertDialogMedia className="rounded-full bg-red-500/10 text-red-400">
            <Trash2 />
          </AlertDialogMedia>
          <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
          <AlertDialogDescription>
            {date ? `The ${date} record` : "This record"} will be permanently removed. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-full">Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="rounded-full bg-red-500 text-white hover:bg-red-600">
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
