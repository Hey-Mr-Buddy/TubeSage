'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import type { BillingInterval } from '@/config/plans';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

let checkoutScriptPromise: Promise<void> | null = null;

function loadCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.Razorpay) return Promise.resolve();
  if (checkoutScriptPromise) return checkoutScriptPromise;
  checkoutScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load payment checkout.'));
    document.body.appendChild(script);
  });
  return checkoutScriptPromise;
}

type Props = {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  billingInterval?: BillingInterval;
  onSuccess?: () => void;
};

export function RazorpayCheckoutButton({ children, className, disabled, billingInterval = 'monthly', onSuccess }: Props) {
  const { user } = useUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const openCheckout = useCallback(async () => {
    if (busy || disabled) return;
    setBusy(true);
    setError('');
    try {
      const orderRes = await fetch('/api/billing/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ billingInterval }),
      });
      const order = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok) throw new Error(order.detail || 'Could not start checkout.');

      await loadCheckoutScript();
      if (!window.Razorpay) throw new Error('Payment checkout unavailable.');

      const email = user?.primaryEmailAddress?.emailAddress;
      const name = user?.fullName || user?.username || undefined;

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency || 'INR',
        name: 'TubeSage Pro',
        description: billingInterval === 'yearly' ? 'Pro pass · 365 days' : 'Pro pass · 30 days',
        order_id: order.orderId,
        prefill: { email, name },
        theme: { color: '#0f766e' },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            const verifyRes = await fetch('/api/billing/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const result = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok) throw new Error(result.detail || 'Payment verification failed.');
            if (mounted.current) {
              setError('');
              onSuccess?.();
            }
          } catch (err) {
            if (mounted.current) setError(err instanceof Error ? err.message : 'Verification failed.');
          }
        },
        modal: {
          ondismiss: () => { if (mounted.current) setBusy(false); },
        },
      });
      rzp.open();
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      // Keep busy until modal dismiss or success; reset on error paths above.
      if (mounted.current && error) setBusy(false);
    }
  }, [busy, disabled, user, onSuccess, error, billingInterval]);

  return (
    <span className="rzp-wrap">
      <button type="button" className={className} disabled={busy || disabled} onClick={() => void openCheckout()}>
        {busy ? 'Opening checkout…' : children}
      </button>
      {error && <small className="rzp-error">{error}</small>}
    </span>
  );
}
