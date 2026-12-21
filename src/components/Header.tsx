import { ArrowLeft, Calculator, HelpCircle, ShieldCheck, User, Users } from 'lucide-react';
import type { HouseholdInput } from '../engine';

interface HeaderProps {
  household: HouseholdInput;
  onOpenPrivacyInfo: () => void;
  onBackToStart: () => void;
}

export function Header({ household, onOpenPrivacyInfo, onBackToStart }: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand + Local Privacy Pill */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  CanTax Studio
                </h1>
                <p className="text-xs text-slate-500">
                  Federal T1 · Ontario ON428 · Revenu Québec TP-1
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenPrivacyInfo}
              title="Learn how CanTax Studio keeps your data 100% private on your device"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-100"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>100% Local &amp; Private</span>
              <span className="inline-flex items-center gap-0.5 border-l border-emerald-200 pl-1.5 text-[11px] font-semibold text-emerald-700 underline decoration-emerald-400 underline-offset-2">
                <HelpCircle className="h-3 w-3" />
                Learn more
              </span>
            </button>
          </div>

          {/* Read-only Locked Workflow Context */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
              {household.taxYear} Return
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
              {household.filingMode === 'coupled' ? (
                <>
                  <Users className="h-3.5 w-3.5 text-indigo-600" />
                  Coupled
                </>
              ) : (
                <>
                  <User className="h-3.5 w-3.5 text-indigo-600" />
                  Individual
                </>
              )}
            </span>
            <button
              type="button"
              onClick={onBackToStart}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Start
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
