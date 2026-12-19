import { useEffect, useId, type ReactNode } from "react";
import { CrossIcon } from "../icons/CrossIcon";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A dialog over the page. Closes with Escape, the × button or a click outside. */
export function Modal({ title, onClose, children }: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-10 flex justify-center items-center">
      <div className="absolute inset-0 bg-slate-500 opacity-50" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative bg-white p-4 rounded w-full max-w-md max-h-screen overflow-y-auto"
      >
        <div className="flex justify-between items-center">
          <h2 id={titleId} className="text-lg m-2">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer">
            <CrossIcon />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
