import { useEffect, useState } from 'react';
import { Check, CreditCard, Lock, ShieldCheck, Sparkles, Unlock, X } from 'lucide-react';
import type { TaxYear } from '../engine';

interface PaywallModalProps {
  open: boolean;
  taxYear: TaxYear;
  onClose: () => void;
  onBypassUnlock: () => void;
}

export function PaywallModal({ open, taxYear, onClose, onBypassUnlock }: PaywallModalProps) {
  const [stripeNotice, setStripeNotice] = useState(false);

  useEffect(() => {
    if (!open) {
      setStripeNotice(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock Official PDF Exports"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 px-6 py-5 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close paywall"
            className="absolute top-4 right-4 rounded-lg p-1.5 text-indigo-100 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-100">
            <Sparkles className="h-3 w-3" />
            V2 Prototype · Export Paywall Sketch
          </div>

          <h2 className="mt-2.5 text-xl font-bold tracking-tight">
            Unlock Official {taxYear} Tax PDFs
          </h2>
          <p className="mt-1 text-xs text-indigo-100/90">
            Calculations, slip parsing, and optimization are always free. Pay once per return to
            export official CRA &amp; Revenu Québec PDF packages.
          </p>

          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tabular-nums">$4.99</span>
            <span className="text-xs font-medium text-indigo-200">CAD · one-time per return</span>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          <ul className="space-y-2 text-xs text-slate-700">
            <li className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                <strong>Official CRA &amp; Revenu Québec PDFs:</strong> T1 General (5005-R /
                5006-R), Ontario ON428 (5006-C), TP-1.D-V, Schedule R &amp; RC381.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                <strong>Unlimited Edits &amp; Re-exports:</strong> Tweak deductions or slips and
                re-download your {taxYear} package as many times as you need.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                <strong>100% Local &amp; Private:</strong> Stripe only handles the $4.99 payment —
                your SIN, slips, and tax numbers never leave this browser.
              </span>
            </li>
          </ul>

          {stripeNotice && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <strong>Prototype Mode:</strong> Stripe Checkout isn&apos;t wired up yet. Use the{' '}
              <strong>Bypass Paywall</strong> button below to preview the unlocked export flow.
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => setStripeNotice(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <CreditCard className="h-4 w-4" />
              Continue to Stripe Checkout — $4.99 CAD
            </button>

            <button
              type="button"
              onClick={() => {
                onBypassUnlock();
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800"
            >
              <Unlock className="h-3.5 w-3.5" />
              Bypass Paywall (Prototype Preview)
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3" />
            Secured by Stripe (V2)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="font-semibold text-slate-600 hover:text-slate-900"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
