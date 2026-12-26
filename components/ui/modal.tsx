"use client";

import { useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";
import { useDict } from "@/lib/i18n/client";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Shown in the top bar next to the close button */
  title?: React.ReactNode;
  /** A line under the title */
  description?: React.ReactNode;
  /** Buttons at the bottom, right-aligned */
  footer?: React.ReactNode;
  /** Parchment (default) or a dark panel, as in the play view */
  tone?: "paper" | "dark";
  /** A wide box for content, or a small one for a question */
  size?: "lg" | "sm";
  className?: string;
  /** Classes for the content box, e.g. "flex flex-col gap-4" */
  bodyClassName?: string;
  children: React.ReactNode;
}

const TONES = {
  paper: {
    box: "bg-dnd-bg text-dnd-ink border-dnd-gold",
    bar: "bg-dnd-bg/95 border-dnd-gold",
    title: "libre text-dnd-red-dark",
    description: "text-dnd-ink/70",
  },
  dark: {
    box: "dark-dialog bg-zinc-900 text-zinc-100 border-line font-sans",
    bar: "bg-zinc-900 border-line",
    title: "font-sans text-zinc-100",
    description: "text-zinc-400",
  },
};

/** A native <dialog>: Escape closes it, focus stays inside, modals can stack */
const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  footer,
  tone = "paper",
  size = "lg",
  className,
  bodyClassName,
  children,
}) => {
  const closeLabel = useDict().ui.close;
  const ref = useRef<HTMLDialogElement>(null);
  const t = TONES[tone];

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // Only a click on the backdrop lands on the dialog element itself
      onClick={(e) => e.target === ref.current && onClose()}
      className={twMerge(
        "m-auto p-0 max-h-[90vh] rounded-2xl border shadow-2xl backdrop:bg-black/70",
        size === "lg" ? "w-[min(64rem,calc(100vw-2rem))]" : "w-[min(28rem,calc(100vw-2rem))]",
        t.box,
        className,
      )}
    >
      {isOpen && (
        <>
          <div className={twMerge("sticky top-0 z-20 flex items-start justify-between gap-4 border-b px-5 py-3", t.bar)}>
            <div className="min-w-0">
              <div className={twMerge("truncate text-lg font-bold", t.title)}>{title}</div>
              {description && <p className={twMerge("mt-0.5 text-sm", t.description)}>{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className={twMerge(
                "h-8 w-8 shrink-0 rounded-lg p-0 text-xl leading-none",
                tone === "dark"
                  ? "bg-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  : "bg-transparent text-dnd-ink/70 hover:bg-dnd-ink/10 hover:text-dnd-ink",
              )}
            >
              &times;
            </button>
          </div>
          <div className={twMerge("p-4 sm:p-5", bodyClassName)}>{children}</div>
          {footer && <div className="flex justify-end gap-2 px-5 pb-5">{footer}</div>}
        </>
      )}
    </dialog>
  );
};

export default Modal;
