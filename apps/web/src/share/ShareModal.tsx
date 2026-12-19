import { useState } from "react";
import { errorMessage } from "../api/errors";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { fieldClass } from "../components/ui/Input";
import { Spinner } from "../components/ui/Spinner";
import { cx } from "../lib/cx";
import { Check, Copy, Link2 } from "lucide-react";
import { shareUrl, useDisableShare, useEnableShare, useShareStatus } from "./useShare";

/** Turn the read-only share link on or off, and copy it. */
export function ShareModal({ onClose }: { onClose: () => void }) {
  const status = useShareStatus();
  const enable = useEnableShare();
  const disable = useDisableShare();
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      // No clipboard access (e.g. a non-HTTPS address): the link is shown to copy by hand.
      setCopied("failed");
    }
  }

  function turnOff() {
    if (!window.confirm("Stop sharing? The link will stop working for everyone who has it.")) return;
    setCopied(null);
    disable.mutate();
  }

  const failure = status.error ?? enable.error ?? disable.error;

  return (
    <Dialog
      title="Share your cards"
      description="A read-only link to all your cards. No sign-in needed to view it."
      onClose={onClose}
    >
      <div className="flex flex-col gap-4 text-sm">
        {status.isPending && (
          <p role="status" className="flex items-center gap-2 text-muted">
            <Spinner /> Loading…
          </p>
        )}

        {status.data && !status.data.shared && (
          <>
            <p className="text-muted">
              Anyone with the link sees your cards and your display name (not your email). They
              can't change anything.
            </p>
            <div>
              <Button
                variant="primary"
                icon={<Link2 className="size-4" />}
                loading={enable.isPending}
                onClick={() => enable.mutate()}
              >
                Create share link
              </Button>
            </div>
          </>
        )}

        {status.data?.shared && status.data.token && (
          <>
            <div>
              <div className="flex gap-2">
                <input
                  readOnly
                  aria-label="Share link"
                  value={shareUrl(status.data.token)}
                  onFocus={(e) => e.target.select()}
                  className={cx(fieldClass, "border-line-strong bg-surface-muted")}
                />
                <Button
                  variant="primary"
                  icon={copied === "yes" ? <Check className="size-4" /> : <Copy className="size-4" />}
                  onClick={() => void copy(shareUrl(status.data.token!))}
                >
                  Copy link
                </Button>
              </div>
              <p role="status" className="mt-1.5 min-h-4 text-xs text-muted">
                {copied === "yes" && "Copied!"}
                {copied === "failed" && "Couldn't copy. Select the link and copy it yourself."}
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
              <p className="text-xs text-muted">Stopping makes this link stop working for good.</p>
              <Button variant="danger" size="sm" loading={disable.isPending} onClick={turnOff}>
                Stop sharing
              </Button>
            </div>
          </>
        )}

        {failure && (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-danger">
            {errorMessage(failure)}
          </p>
        )}
      </div>
    </Dialog>
  );
}
