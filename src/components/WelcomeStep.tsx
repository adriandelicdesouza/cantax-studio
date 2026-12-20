import { ArrowRight, Calculator, FileEdit, FileUp, HelpCircle, ShieldCheck, Sparkles, User, Users } from 'lucide-react';
import { TAX_YEARS, type HouseholdInput, type ParsedDocumentResult, type TaxYear } from '../engine';
import { DocumentDropzone } from './DocumentDropzone';

interface WelcomeStepProps {
  household: HouseholdInput;
  recentResults: ParsedDocumentResult[];
  onChangeRecentResults: (docs: ParsedDocumentResult[]) => void;
  onApplyDocuments: (docs: ParsedDocumentResult[], target: 'primary' | 'spouse') => void;
  canUndo: boolean;
  onUndo: () => void;
  onChangeTaxYear: (year: TaxYear) => void;
  onChangeFilingMode: (mode: 'individual' | 'coupled') => void;
  onStartManual: () => void;
  onContinueToReview: () => void;
  onOpenPrivacyInfo: () => void;
}

export function WelcomeStep({
  household,
  recentResults,
  onChangeRecentResults,
  onApplyDocuments,
  canUndo,
  onUndo,
  onChangeTaxYear,
  onChangeFilingMode,
  onStartManual,
  onContinueToReview,
  onOpenPrivacyInfo,
}: WelcomeStepProps) {
  const hasImportedDocs = recentResults.some((d) => d.docType !== 'UNKNOWN');

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">CanTax Studio</h1>
              <p className="text-xs text-slate-500">
                Federal CRA T1 · Ontario ON428 · Revenu Québec TP-1
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenPrivacyInfo}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-100"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>100% Local &amp; Private</span>
            <span className="inline-flex items-center gap-0.5 border-l border-emerald-200 pl-2 text-emerald-700 underline decoration-emerald-400 underline-offset-2">
              <HelpCircle className="h-3.5 w-3.5" />
              Learn more
            </span>
          </button>
        </div>

        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600">
          Drop your tax slips once to autofill your entire return, or start manually step by step —
          then review, override anything you need, and export directly into official CRA &amp;
          Revenu Québec PDF packages.
        </p>

        {/* Compact Year & Filing Mode Picker */}
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-indigo-100 pt-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Tax Year</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              {TAX_YEARS.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => onChangeTaxYear(yr)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums transition ${
                    household.taxYear === yr
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Filing</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => onChangeFilingMode('individual')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  household.filingMode === 'individual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="h-3.5 w-3.5" /> Individual
              </button>
              <button
                type="button"
                onClick={() => onChangeFilingMode('coupled')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  household.filingMode === 'coupled'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="h-3.5 w-3.5" /> Coupled
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Choice 1: Drag & Drop Import */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-indigo-700 uppercase">
          <FileUp className="h-4 w-4" />
          Option 1 · Autofill from Tax Documents
        </div>

        <DocumentDropzone
          household={household}
          recentResults={recentResults}
          onChangeRecentResults={onChangeRecentResults}
          onApplyDocuments={onApplyDocuments}
          canUndo={canUndo}
          onUndo={onUndo}
        />

        {hasImportedDocs && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-start gap-2.5 text-xs text-emerald-900">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <div className="font-bold">Documents autofilled across all tabs</div>
                <p className="mt-0.5 text-emerald-800">
                  Continue to review or override your personal profile, slips, and deductions step
                  by step.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onContinueToReview}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
            >
              Review &amp; Continue <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200" />
        <span className="mx-3 shrink-0 text-xs font-semibold text-slate-400 uppercase">or</span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      {/* Choice 2: Manual Fill */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <FileEdit className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Option 2 · Manual Entry
              </div>
              <h3 className="mt-0.5 text-base font-bold text-slate-900">
                Fill Out Manually Step by Step
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Start with a blank return and enter your profile, slips, and deductions directly.
                You can return to Start anytime to import PDFs later.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartManual}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            Continue Manually <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
