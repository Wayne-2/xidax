"use client";

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useAccount } from "@/components/AccountProvider";
import { onConsentChange } from "@/lib/consent";
import { clearDraft, readDraft, saveDraft } from "@/lib/form-drafts";

type Options = {
  /** Debounce before writing to localStorage. */
  delay?: number;
  /** Turn persistence off for this field (e.g. passwords). */
  enabled?: boolean;
};

function mergeValue<T>(current: T, saved: T): T {
  if (
    current &&
    saved &&
    typeof current === "object" &&
    typeof saved === "object" &&
    !Array.isArray(current) &&
    !Array.isArray(saved)
  ) {
    return { ...(current as object), ...(saved as object) } as T;
  }
  return saved;
}

/**
 * useState that restores an account-scoped draft from localStorage on mount
 * and saves changes back (debounced) once the visitor has accepted optional
 * storage. Drafts are keyed by the signed-in account id, never by device alone.
 */
export function usePersistedState<T>(
  id: string,
  initial: T,
  options: Options = {}
): [T, Dispatch<SetStateAction<T>>, { ready: boolean; reset: () => void }] {
  const { delay = 350, enabled = true } = options;
  const { user, ready: accountReady } = useAccount();
  const scope = user?.id ? `user:${user.id}` : null;
  const active = enabled && Boolean(scope) && accountReady;

  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const initialRef = useRef(initial);
  const valueRef = useRef(value);
  const scopeRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    if (!accountReady) return;

    const previous = scopeRef.current;
    const changed = previous !== scope;

    // Flush the outgoing account's latest value before switching accounts.
    if (changed && previous) {
      saveDraft(previous, id, valueRef.current);
    }

    scopeRef.current = scope;

    if (!scope) {
      if (changed) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- clear when signed out
        setValue(initialRef.current);
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore complete
      setReady(true);
      return;
    }

    const saved = readDraft<T>(scope, id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- account-scoped restore
    setValue((current) => {
      const base = changed ? initialRef.current : current;
      return saved !== null && saved !== undefined ? mergeValue(base, saved) : base;
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore complete
    setReady(true);
  }, [accountReady, scope, id]);

  useEffect(() => {
    if (!active || !scope || !ready) return;

    const timer = window.setTimeout(() => saveDraft(scope, id, value), delay);
    return () => window.clearTimeout(timer);
  }, [active, scope, id, value, ready, delay]);

  // If the visitor fills a form before accepting, persist what they typed as
  // soon as they accept the banner.
  useEffect(() => {
    if (!active || !scope) return;

    return onConsentChange((next) => {
      if (next === "accepted") saveDraft(scope, id, valueRef.current);
    });
  }, [active, scope, id]);

  return [
    value,
    setValue,
    {
      ready,
      reset: () => {
        if (scope) clearDraft(scope, id);
        setValue(initialRef.current);
      },
    },
  ];
}
