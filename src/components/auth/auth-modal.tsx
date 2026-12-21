"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import "./auth-modal.css";

const EXIT_MS = 220;

/**
 * Native <dialog> opened with showModal(): focus is trapped, Esc works, the page behind is
 * inert, and it renders in the top layer. Closing plays the exit animation, then goes back
 * in history so the URL returns to the page underneath.
 *
 * Next.js keeps a route it navigates away from mounted but hidden (React <Activity>), so the
 * dialog must also close when its effects are torn down, or it would stay "open" while hidden
 * and keep the page's scroll locked. The closing flag lives on the element, not in state, so it
 * is cleared whenever the modal is shown again.
 */
export function AuthModal({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    delete dialog.dataset.closing;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  function close() {
    const dialog = ref.current;
    if (!dialog || dialog.dataset.closing !== undefined) return;
    dialog.dataset.closing = "";
    setTimeout(() => router.back(), EXIT_MS);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="auth-title"
      className="auth-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-[2rem] bg-white p-0 text-ink shadow-2xl shadow-red-950/30"
      onCancel={(e) => {
        e.preventDefault(); // Esc: run our exit animation instead of closing instantly
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close(); // backdrop click
      }}
    >
      <div className="grid md:grid-cols-[1fr_1.1fr]">
        {aside && <div className="relative hidden bg-brand md:block">{aside}</div>}
        <div className="relative p-8 sm:p-10">
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="absolute right-4 top-4 grid size-10 place-items-center rounded-full text-muted transition hover:rotate-90 hover:bg-brand-soft hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
          {children}
        </div>
      </div>
    </dialog>
  );
}
