"use client";

import { useEffect, useState } from "react";

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const seconds = total % 60;

  if (days > 0) {
    return `${days}d ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m`;
  }

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
  }

  return `${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

type Props = {
  startsAt?: string | null;
  expiresAt?: string | null;
  className?: string;
  prefix?: string;
  showWhenExpired?: boolean;
};

/**
 * Live countdown for a promo window. Renders nothing on the server / first
 * paint, then ticks once per second on the client.
 */
export default function PromoCountdown({
  startsAt,
  expiresAt,
  className = "",
  prefix,
  showWhenExpired = true,
}: Props) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start client clock after mount
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (now === null) return null;

  const start = startsAt ? Date.parse(startsAt) : NaN;
  const end = expiresAt ? Date.parse(expiresAt) : NaN;

  if (Number.isFinite(start) && now < start) {
    return (
      <span className={className}>
        {prefix ?? "Starts in"} {formatRemaining(start - now)}
      </span>
    );
  }

  if (!Number.isFinite(end)) return null;

  if (now >= end) {
    return showWhenExpired ? <span className={className}>Expired</span> : null;
  }

  return (
    <span className={className}>
      {prefix ?? "Ends in"} {formatRemaining(end - now)}
    </span>
  );
}
