import { useState } from "react";
import { errorMessage } from "../api/errors";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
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
    <Modal title="Share your cards" onClose={onClose}>
      <div className="m-2 text-sm text-gray-700 flex flex-col gap-3">
        {status.isPending && <p role="status">Loading…</p>}

        {status.data && !status.data.shared && (
          <>
            <p>
              Anyone with the link can see all your cards and your display name (not your email).
              They can't change anything.
            </p>
            <div>
              <Button
                variant="primary"
                text={enable.isPending ? "Creating link…" : "Create share link"}
                loading={enable.isPending}
                onClick={() => enable.mutate()}
              />
            </div>
          </>
        )}

        {status.data?.shared && status.data.token && (
          <>
            <p>Anyone with this link can see all your cards:</p>
            <input
              readOnly
              aria-label="Share link"
              value={shareUrl(status.data.token)}
              onFocus={(e) => e.target.select()}
              className="w-full px-3 py-2 border border-gray-300 rounded bg-gray-100"
            />
            <div className="flex gap-2 items-center">
              <Button variant="primary" text="Copy link" onClick={() => void copy(shareUrl(status.data.token!))} />
              <Button
                variant="secondary"
                text={disable.isPending ? "Stopping…" : "Stop sharing"}
                loading={disable.isPending}
                onClick={turnOff}
              />
              <span role="status">
                {copied === "yes" && "Copied!"}
                {copied === "failed" && "Couldn't copy. Select the link and copy it yourself."}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Stopping and sharing again makes a new link; the old one never works again.
            </p>
          </>
        )}

        {failure && (
          <p role="alert" className="text-red-600">
            {errorMessage(failure)}
          </p>
        )}
      </div>
    </Modal>
  );
}
