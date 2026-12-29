"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { quietButton } from "./button";

type Props = { label: string; onClose: () => void; children: ReactNode };

/** A window over the page. Closes with its button, Escape or a tap outside. */
export function Dialog({ label, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto max-h-[92dvh] w-[min(28rem,calc(100vw-1.5rem))] overflow-y-auto bg-ground text-ink backdrop:bg-black/70"
    >
      <div className="flex flex-col gap-9 p-5">
        {children}
        <button type="button" onClick={onClose} className={`${quietButton} self-start`}>
          Close
        </button>
      </div>
    </dialog>
  );
}
