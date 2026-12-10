"use client";

import { useEffect, useState } from "react";

export default function PaymentSuccessModal({
  reference,
  total,
  email,
  onClose,
}: {
  reference: string;
  total: number;
  email: string;
  onClose: () => void;
}) {
  const [show, setShow] = useState(true);

  useEffect(() => {
    if (show) {
      const timeout = setTimeout(() => setShow(false), 5000);
      return () => clearTimeout(timeout);
    }
  }, [show]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30">
      <div role="dialog" aria-modal="true" aria-labelledby="payment-success-title" className="bg-white rounded-2xl p-6 sm:p-8 w-full max-w-md mx-4">
        <h2 id="payment-success-title" className="text-xl font-semibold mb-4">Payment received!</h2>
        <p>Your order <strong>{reference}</strong> has been paid.</p>
        <p className="mt-2">A receipt has been sent to <a href={`mailto:${email}`}>{email}</a>.</p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            onClick={() => navigator.clipboard.writeText(reference)}
            className="w-full rounded-xl bg-[#5965F5] px-4 py-2.5 text-sm font-semibold text-white sm:w-auto">
            Copy reference
          </button>
          <button
            onClick={() => {
              setShow(false);
              onClose();
            }}
            className="w-full rounded-xl border border-[#DCE1ED] px-4 py-2.5 text-sm text-[#20212B] sm:w-auto">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}