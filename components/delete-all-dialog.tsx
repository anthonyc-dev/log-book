"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Loader2, Trash2, TriangleAlert } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PHRASE = "DELETE";

interface DeleteAllDialogProps {
  /** e.g. "/api/logbook" */
  endpoint: string;
  /** e.g. "daily" or "overtime" */
  label: string;
  count: number;
  onDeleted: () => void;
}

/** Wipe every record of one logbook, gated by typing a confirmation phrase. */
export function DeleteAllDialog({ endpoint, label, count, onDeleted }: DeleteAllDialogProps) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);

  const handleDelete = async () => {
    setPending(true);
    try {
      const res = await axios.delete<{ deleted: number }>(endpoint, { data: { confirm: PHRASE } });
      toast.success(`Deleted ${res.data.deleted} ${label} record${res.data.deleted === 1 ? "" : "s"}`);
      setOpen(false);
      onDeleted();
    } catch {
      toast.error("Could not delete records. Nothing was removed.");
    } finally {
      setPending(false);
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setTyped("");
      }}
    >
      <AlertDialogTrigger
        disabled={count === 0}
        className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-zinc-500 transition-colors hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-400 disabled:pointer-events-none disabled:opacity-40"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden />
        Delete all
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-[20px] border border-border">
        <AlertDialogHeader>
          <AlertDialogMedia className="rounded-full bg-red-500/10 text-red-400">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>
            Delete all {count} {label} record{count === 1 ? "" : "s"}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes every {label} entry, including any session that is still running. It
            cannot be undone. Export a copy first if you might need it.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (typed === PHRASE) handleDelete();
          }}
          className="space-y-2"
        >
          <label htmlFor="delete-all-confirm" className="text-sm text-muted-foreground">
            Type <span className="font-mono font-semibold text-foreground">{PHRASE}</span> to confirm
          </label>
          <Input
            id="delete-all-confirm"
            autoComplete="off"
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="h-10 rounded-full font-mono tracking-widest"
          />
        </form>

        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
          <Button
            type="button"
            onClick={handleDelete}
            disabled={typed !== PHRASE || pending}
            className="rounded-full bg-red-500 text-white hover:bg-red-600"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            Delete everything
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
