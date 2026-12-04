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
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-2xl p-8 w-full max-w-md mx-4">
        <h2 className="text-xl font-semibold mb-4">Payment received!</h2>
        <p>Your order <strong>{reference}</strong> has been paid.</p>
        <p className="mt-2">A receipt has been sent to <a href={`mailto:${email}`}>{email}</a>.</p>

        <div className="mt-6 flex gap-2">
          <button
            onClick={() => navigator.clipboard.writeText(reference)}
            className="rounded-xl bg-[#5965F5] px-4 py-2 text-sm font-semibold text-white">
            Copy reference
          </button>
          <button
            onClick={() => {
              setShow(false);
              onClose();
            }}
            className="rounded-xl border border-[#DCE1ED] px-4 py-2 text-sm text-[#20212B]">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}