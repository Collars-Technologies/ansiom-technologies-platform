"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react";
import { messageOf } from "./client";
import { Button } from "./ui";

interface Question {
  title: string;
  text: string;
  /** The button that goes ahead says what it does, such as "Delete". */
  action: string;
}

interface Feedback {
  done: (text: string) => void;
  failed: (error: unknown) => void;
  /** Asks before something that is hard to undo. */
  confirm: (question: Question) => Promise<boolean>;
}

const Context = createContext<Feedback | null>(null);
const SHOWN_MS = 5000;

export function useFeedback(): Feedback {
  const feedback = useContext(Context);
  if (!feedback) throw new Error("FeedbackProvider is missing");
  return feedback;
}

interface Toast {
  id: number;
  text: string;
  error: boolean;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<(yes: boolean) => void>(() => {});
  const next = useRef(0);

  const close = useCallback((id: number) => setToasts((list) => list.filter((toast) => toast.id !== id)), []);
  const value = useMemo<Feedback>(() => {
    const add = (text: string, error: boolean) => {
      const id = next.current++;
      setToasts((list) => [...list.slice(-2), { id, text, error }]);
      // Errors stay until someone closes them.
      if (!error) window.setTimeout(() => close(id), SHOWN_MS);
    };
    return {
      done: (text) => add(text, false),
      failed: (error) => add(messageOf(error), true),
      confirm: (asked) =>
        new Promise((resolve) => {
          answer.current = resolve;
          setQuestion(asked);
          dialog.current?.showModal();
        }),
    };
  }, [close]);

  const reply = (yes: boolean) => {
    answer.current(yes);
    answer.current = () => {};
    dialog.current?.close();
  };

  return (
    <Context.Provider value={value}>
      {children}
      <dialog
        ref={dialog}
        onClose={() => reply(false)}
        aria-labelledby="confirm-title"
        className="m-auto w-full max-w-md rounded-2xl p-6 text-text shadow-raised backdrop:bg-ink/50"
      >
        <h2 id="confirm-title" className="text-xl">
          {question?.title}
        </h2>
        <p className="mt-3">{question?.text}</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button onClick={() => reply(false)}>Cancel</Button>
          <Button look="danger" onClick={() => reply(true)}>
            {question?.action}
          </Button>
        </div>
      </dialog>
      {/* A popover-like layer above open dialogs is not possible for a plain div, so dialogs repeat errors themselves. */}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 grid justify-items-center gap-2 sm:left-auto sm:w-96">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.error ? "alert" : "status"}
            className={`pointer-events-auto flex w-full items-center justify-between gap-3 rounded-2xl py-2 pr-2 pl-5 text-white shadow-raised ${
              toast.error ? "bg-danger" : "bg-ink"
            }`}
          >
            <span>{toast.text}</span>
            <button type="button" aria-label="Close message" onClick={() => close(toast.id)} className="grid size-11 shrink-0 place-items-center text-xl">
              ×
            </button>
          </div>
        ))}
      </div>
    </Context.Provider>
  );
}
