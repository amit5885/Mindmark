import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { IconButton } from "./IconButton";

interface DialogProps {
  title: string;
  /** One line under the title; also read out by screen readers. */
  description?: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * A dialog over the page, shown while mounted. Radix handles what's easy to
 * get wrong: focus moves in and stays inside, Escape and outside clicks
 * close it, focus returns to the button that opened it, and the page behind
 * is hidden from screen readers and doesn't scroll. On phones it sits at the
 * bottom, full width.
 */
export function Dialog({ title, description, onClose, children }: DialogProps) {
  // Our dialogs open from state, not from a Radix trigger, so Radix can't
  // know what opened them (it would focus nothing). Remember it, and put
  // focus back from Radix's own close hook: an unmount effect of ours would
  // also run in React's dev-mode double mount and pull focus out on open.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);

  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <RadixDialog.Content
          // Without a description, say so (Radix otherwise warns about it).
          {...(!description && { "aria-describedby": undefined })}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener?.isConnected) opener.focus();
          }}
          className="fixed z-50 inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto rounded-t-2xl border border-line bg-surface p-5 shadow-xl sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <RadixDialog.Title className="font-serif text-xl font-medium">{title}</RadixDialog.Title>
              {description && (
                <RadixDialog.Description className="mt-1 text-sm text-muted">{description}</RadixDialog.Description>
              )}
            </div>
            <RadixDialog.Close asChild>
              <IconButton label="Close" icon={<X className="size-4" />} className="-mr-1 -mt-1" />
            </RadixDialog.Close>
          </div>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
