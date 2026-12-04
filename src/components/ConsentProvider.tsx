"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  clearConsent,
  readConsent,
  writeConsent,
  type ConsentValue,
} from "@/lib/consent";

type ConsentContextValue = {
  consent: ConsentValue | null;
  ready: boolean;
  accept: () => void;
  decline: () => void;
  reset: () => void;
};

const Ctx = createContext<ConsentContextValue>({
  consent: null,
  ready: false,
  accept: () => undefined,
  decline: () => undefined,
  reset: () => undefined,
});

export function ConsentProvider({ children }: { children: React.ReactNode }) {
  const [consent, setConsent] = useState<ConsentValue | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read persisted consent after mount
    setConsent(readConsent());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mark consent loaded
    setReady(true);
  }, []);

  const accept = useCallback(() => {
    writeConsent("accepted");
    setConsent("accepted");
  }, []);

  const decline = useCallback(() => {
    writeConsent("declined");
    setConsent("declined");
  }, []);

  const reset = useCallback(() => {
    clearConsent();
    setConsent(null);
  }, []);

  const value = useMemo(
    () => ({ consent, ready, accept, decline, reset }),
    [consent, ready, accept, decline, reset]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConsent(): ConsentContextValue {
  return useContext(Ctx);
}
