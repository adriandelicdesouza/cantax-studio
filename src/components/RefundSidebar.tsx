import { ArrowLeftRight, Lock, TrendingDown, TrendingUp } from 'lucide-react';
import type { HouseholdInput, HouseholdReturnResult } from '../engine';
import { formatCurrency, formatPercent, getScenarioMeta } from '../utils/format';

interface RefundSidebarProps {
  household: HouseholdInput;
  result: HouseholdReturnResult;
  isExportUnlocked: boolean;
  onRequestUnlock: () => void;
  onJumpToCrossProvince: () => void;
}

export function RefundSidebar({
  household,
  result,
  isExportUnlocked,
  onRequestUnlock,
  onJumpToCrossProvince,
}: RefundSidebarProps) {
  const isRefund = result.combinedNetBalance >= 0;
  const primaryScenario = getScenarioMeta(result.primary.crossProvince.scenario);
  const hasAnyQC =
    result.primary.residenceProvince === 'QC' || result.spouse?.residenceProvince === 'QC';
  const hasAnyON =
    result.primary.residenceProvince === 'ON' || result.spouse?.residenceProvince === 'ON';

  const combinedEffectiveRate =
    result.combinedTotalIncome > 0
      ? (result.combinedTotalTax / result.combinedTotalIncome) * 100
      : 0;

  const pillColors =
    primaryScenario.tone === 'amber'
      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
      : primaryScenario.tone === 'indigo'
        ? 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
        : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100';

  return (
    <aside className="no-print space-y-4 lg:sticky lg:top-20">
      {/* Net Refund / Balance Owing Hero */}
      <div
        className={`relative overflow-hidden rounded-2xl border p-5 shadow-sm ${
          isRefund
            ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white'
            : 'border-rose-200 bg-gradient-to-br from-rose-50 via-white to-white'
        }`}
      >
        {!isExportUnlocked && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/75 p-4 text-center backdrop-blur-[2px]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
              <Lock className="h-4 w-4" />
            </div>
            <div className="mt-2 text-xs font-bold text-slate-900">Finalized Results Locked</div>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Unlock your exact refund &amp; tax breakdown for <strong>$4.99</strong>
            </p>
            <button
              type="button"
              onClick={onRequestUnlock}
              className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-indigo-700"
            >
              Unlock — $4.99
            </button>
          </div>
        )}

        <div className={!isExportUnlocked ? 'pointer-events-none select-none blur-sm' : ''}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            {household.filingMode === 'coupled' ? 'Combined Net Balance' : 'Estimated Net Balance'}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
              isRefund
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-rose-100 text-rose-800'
            }`}
          >
            {isRefund ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            {isRefund ? 'Refund' : 'Balance Owing'}
          </span>
        </div>

        <div
          className={`mt-2 text-3xl font-bold tracking-tight tabular-nums ${
            isRefund ? 'text-emerald-700' : 'text-rose-700'
          }`}
        >
          {formatCurrency(Math.abs(result.combinedNetBalance))}
        </div>

        {/* Agency Split */}
        <div className="mt-4 space-y-2 border-t border-slate-200/80 pt-3 text-xs">
          {hasAnyQC ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">CRA T1 Balance</span>
                <span
                  className={`font-semibold tabular-nums ${
                    result.combinedFederalBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {result.combinedFederalBalance >= 0 ? 'Refund ' : 'Owing '}
                  {formatCurrency(Math.abs(result.combinedFederalBalance))}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Revenu Québec TP-1</span>
                <span
                  className={`font-semibold tabular-nums ${
                    result.combinedQuebecBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {result.combinedQuebecBalance >= 0 ? 'Refund ' : 'Owing '}
                  {formatCurrency(Math.abs(result.combinedQuebecBalance))}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Net Federal Tax (Line 42000)</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(
                    result.primary.federal.netFederalTaxLine42000 +
                      (result.spouse?.federal.netFederalTaxLine42000 ?? 0)
                  )}
                </span>
              </div>
              {hasAnyON && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Ontario ON428 (Line 42800)</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(
                      (result.primary.ontario?.totalOntarioTax ?? 0) +
                        (result.spouse?.ontario?.totalOntarioTax ?? 0)
                    )}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
        </div>
      </div>

      {/* Cross-Province Scenario Pill */}
      <button
        type="button"
        onClick={onJumpToCrossProvince}
        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${pillColors}`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{primaryScenario.shortLabel}</span>
          </div>
          <p className="mt-0.5 text-[11px] opacity-85">
            File: {result.primary.crossProvince.agenciesToFile.join(' + ')} · Inspect Lab →
          </p>
        </div>
      </button>

      {/* Core Tax Metrics */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
          {result.taxYear} Tax Snapshot
        </h3>

        <dl className="mt-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">Total Income</dt>
            <dd className="font-semibold text-slate-900 tabular-nums">
              {formatCurrency(result.combinedTotalIncome)}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">Taxable Income</dt>
            <dd className="font-semibold text-slate-900 tabular-nums">
              {formatCurrency(result.combinedTaxableIncome)}
            </dd>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-2">
            <dt className="text-slate-600">Total Tax Payable</dt>
            <dd className="font-bold text-slate-900 tabular-nums">
              {formatCurrency(result.combinedTotalTax)}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">Effective Tax Rate</dt>
            <dd className="font-semibold text-indigo-700 tabular-nums">
              {formatPercent(combinedEffectiveRate)}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">
              {household.filingMode === 'coupled' ? 'Primary Marginal Rate' : 'Combined Marginal Rate'}
            </dt>
            <dd className="font-semibold text-indigo-700 tabular-nums">
              {formatPercent(result.primary.combinedMarginalRate)}
            </dd>
          </div>
          {household.filingMode === 'coupled' && result.spouse && (
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">Spouse Marginal Rate</dt>
              <dd className="font-semibold text-indigo-700 tabular-nums">
                {formatPercent(result.spouse.combinedMarginalRate)}
              </dd>
            </div>
          )}
        </dl>

        {/* Per-Taxpayer Breakdown when Coupled */}
        {household.filingMode === 'coupled' && result.spouse && (
          <div className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-xs">
            <div className="font-semibold text-slate-700">By Taxpayer</div>
            <div className="flex items-center justify-between">
              <span className="truncate text-slate-600">
                {household.primary.name || 'Primary'} ({result.primary.residenceProvince})
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  result.primary.combinedRefundOrOwing >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {result.primary.combinedRefundOrOwing >= 0 ? '+' : '-'}
                {formatCurrency(Math.abs(result.primary.combinedRefundOrOwing))}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="truncate text-slate-600">
                {household.spouse.name || 'Spouse'} ({result.spouse.residenceProvince})
              </span>
              <span
                className={`font-semibold tabular-nums ${
                  result.spouse.combinedRefundOrOwing >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {result.spouse.combinedRefundOrOwing >= 0 ? '+' : '-'}
                {formatCurrency(Math.abs(result.spouse.combinedRefundOrOwing))}
              </span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
