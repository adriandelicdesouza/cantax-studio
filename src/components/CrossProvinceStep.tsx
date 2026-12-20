import { useState } from 'react';
import { AlertTriangle, ArrowLeftRight, CheckCircle2, FileCheck2, Info } from 'lucide-react';
import type { HouseholdInput, HouseholdReturnResult, TaxpayerInput } from '../engine';
import { formatCurrency, formatPercent, getScenarioMeta } from '../utils/format';

interface CrossProvinceStepProps {
  household: HouseholdInput;
  result: HouseholdReturnResult;
  onUpdateTaxpayer: (who: 'primary' | 'spouse', patch: Partial<TaxpayerInput>) => void;
}

export function CrossProvinceStep({
  household,
  result,
  onUpdateTaxpayer,
}: CrossProvinceStepProps) {
  const [activePerson, setActivePerson] = useState<'primary' | 'spouse'>('primary');
  const who: 'primary' | 'spouse' =
    household.filingMode === 'coupled' ? activePerson : 'primary';

  const tpInput = who === 'primary' ? household.primary : household.spouse;
  const tpRes = who === 'primary' ? result.primary : result.spouse!;
  const cp = tpRes.crossProvince;
  const scenarioMeta = getScenarioMeta(cp.scenario);

  const bannerClasses =
    scenarioMeta.tone === 'amber'
      ? 'border-amber-300 bg-amber-50 text-amber-950'
      : scenarioMeta.tone === 'indigo'
        ? 'border-indigo-200 bg-indigo-50 text-indigo-950'
        : 'border-emerald-200 bg-emerald-50 text-emerald-950';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">ON ↔ QC Cross-Province Lab</h2>
          <p className="mt-1 text-sm text-slate-600">
            Interactive reconciliation for Form RC381 (CPP/QPP), CRA Line 43800 ↔ TP-1 Line 454,
            Schedule R QPIP, EI overpayment, and RL-1 Boxes E &amp; J.
          </p>
        </div>

        {household.filingMode === 'coupled' && (
          <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActivePerson('primary')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                who === 'primary'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {household.primary.name || 'Primary'} ({household.primary.residenceProvince})
            </button>
            <button
              type="button"
              onClick={() => setActivePerson('spouse')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                who === 'spouse'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {household.spouse.name || 'Spouse'} ({household.spouse.residenceProvince})
            </button>
          </div>
        )}
      </div>

      {/* Scenario Banner */}
      <div className={`rounded-2xl border p-4 ${bannerClasses}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {scenarioMeta.tone === 'amber' ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            )}
            <div>
              <div className="text-sm font-bold">{scenarioMeta.label}</div>
              <p className="mt-1 text-xs opacity-90">{scenarioMeta.summary}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {cp.agenciesToFile.map((agency) => (
              <span
                key={agency}
                className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-xs"
              >
                <FileCheck2 className="h-3.5 w-3.5 text-indigo-600" />
                File: {agency}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Line 43800 ↔ TP-1 Line 454 Transfer Control (QC residents) */}
      {tpInput.residenceProvince === 'QC' && (
        <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                CRA Line 43800 ↔ Revenu Québec TP-1 Line 454 Tax Transfer
              </h3>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-indigo-700">
              <input
                type="checkbox"
                checked={tpInput.autoLine43800}
                onChange={(e) => onUpdateTaxpayer(who, { autoLine43800: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Auto-Optimize Transfer
            </label>
          </div>

          <p className="mt-1.5 text-xs text-slate-600">
            Quebec residents with outside-QC Box 22 tax withheld (
            <strong className="tabular-nums">{formatCurrency(cp.outOfProvinceTaxWithheld)}</strong>)
            can transfer up to <strong>45%</strong> (
            <strong className="tabular-nums">{formatCurrency(cp.maxLine43800Transfer)}</strong>) from
            CRA to Revenu Québec. RL-1 Box E is strictly excluded from this 45% cap.
          </p>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-700">
                Transfer Percentage:{' '}
                <span className="text-indigo-700 tabular-nums">
                  {formatPercent(cp.actualLine43800Percent)}
                </span>
              </span>
              <span className="text-indigo-700 tabular-nums">
                {formatCurrency(cp.actualLine43800Transfer)} transferred
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={45}
              step={0.5}
              disabled={tpInput.autoLine43800 || cp.outOfProvinceTaxWithheld <= 0}
              value={tpInput.autoLine43800 ? cp.actualLine43800Percent : tpInput.manualLine43800Percent}
              onChange={(e) =>
                onUpdateTaxpayer(who, {
                  autoLine43800: false,
                  manualLine43800Percent: parseFloat(e.target.value),
                })
              }
              className="mt-2 w-full accent-indigo-600 disabled:opacity-50"
            />
            <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
              <span>0% ($0.00)</span>
              <span>22.5%</span>
              <span>45% Max ({formatCurrency(cp.maxLine43800Transfer)})</span>
            </div>
          </div>

          {/* Live CRA vs RQ Balance Preview */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                CRA T1 Balance (after Line 43800)
              </div>
              <div
                className={`mt-1 text-lg font-bold tabular-nums ${
                  tpRes.federal.netBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {tpRes.federal.netBalance >= 0 ? 'Refund ' : 'Owing '}
                {formatCurrency(Math.abs(tpRes.federal.netBalance))}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Revenu Québec TP-1 Balance (after Line 454)
              </div>
              <div
                className={`mt-1 text-lg font-bold tabular-nums ${
                  (tpRes.quebec?.netBalance ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {(tpRes.quebec?.netBalance ?? 0) >= 0 ? 'Refund ' : 'Owing '}
                {formatCurrency(Math.abs(tpRes.quebec?.netBalance ?? 0))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5 Reconciliation Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Form RC381 */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Form RC381 · CPP / QPP Reconciliation
          </h3>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-600">CPP1 + CPP2 Paid</dt>
              <dd className="font-medium tabular-nums">
                {formatCurrency(cp.cpp1Paid + cp.cpp2Paid)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">QPP1 + QPP2 Paid</dt>
              <dd className="font-medium tabular-nums">
                {formatCurrency(cp.qpp1Paid + cp.qpp2Paid)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Allowable Base Credit (Line 30800)</dt>
              <dd className="font-medium tabular-nums">{formatCurrency(cp.allowableTier1Base)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Enhanced Deduction (Line 22215 / QC 248)</dt>
              <dd className="font-medium tabular-nums">
                {formatCurrency(cp.totalEnhancedDeduction)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2">
              <dt className="font-semibold text-slate-900">Overpayment Refund (Line 44800)</dt>
              <dd
                className={`font-bold tabular-nums ${
                  cp.cppQppOverpayment > 0 ? 'text-emerald-700' : 'text-slate-700'
                }`}
              >
                {formatCurrency(cp.cppQppOverpayment)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Schedule R QPIP */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Schedule R · QPIP Reconciliation
          </h3>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-600">Eligible Employment Earnings</dt>
              <dd className="font-medium tabular-nums">
                {formatCurrency(cp.totalQpipEligibleEmploymentIncome)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">QPIP Paid on Slips (Box 55 / RL-1 H)</dt>
              <dd className="font-medium tabular-nums">{formatCurrency(cp.qpipPaidOnSlips)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Schedule R Payable (TP-1 Line 439)</dt>
              <dd
                className={`font-semibold tabular-nums ${
                  cp.scheduleRQpipPayable > 0 ? 'text-amber-700' : 'text-slate-700'
                }`}
              >
                {formatCurrency(cp.scheduleRQpipPayable)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2">
              <dt className="font-semibold text-slate-900">CRA QPIP Credit (Line 31205)</dt>
              <dd className="font-bold text-indigo-700 tabular-nums">
                {formatCurrency(cp.allowableQpipCredit)}
              </dd>
            </div>
          </dl>
        </div>

        {/* EI Overpayment */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            EI Premium Reconciliation (Line 45000)
          </h3>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-600">Total EI Paid on Slips</dt>
              <dd className="font-medium tabular-nums">{formatCurrency(cp.totalEiPaid)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">
                Required EI ({tpInput.residenceProvince} resident rate)
              </dt>
              <dd className="font-medium tabular-nums">{formatCurrency(cp.requiredEi)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2">
              <dt className="font-semibold text-slate-900">EI Overpayment Refund (Line 45000)</dt>
              <dd
                className={`font-bold tabular-nums ${
                  cp.eiOverpayment > 0 ? 'text-emerald-700' : 'text-slate-700'
                }`}
              >
                {formatCurrency(cp.eiOverpayment)}
              </dd>
            </div>
          </dl>
        </div>

        {/* RL-1 Box E & Box J */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            RL-1 Box E &amp; Box J Treatment
          </h3>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-600">RL-1 Box E (QC Tax Withheld)</dt>
              <dd className="font-medium tabular-nums">
                {formatCurrency(cp.rl1BoxEQuebecTaxWithheld)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Applied To</dt>
              <dd className="font-semibold text-indigo-700">
                {tpInput.residenceProvince === 'ON'
                  ? 'CRA Line 43700 directly'
                  : 'Revenu Québec TP-1 Line 451'}
              </dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2">
              <dt className="text-slate-600">RL-1 Box J (Private Health Plan)</dt>
              <dd className="font-medium tabular-nums">
                {formatCurrency(cp.rl1BoxJPrivateHealthBenefit)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Taxable Scope</dt>
              <dd className="font-semibold text-amber-700">
                {tpInput.residenceProvince === 'QC'
                  ? 'TP-1 Line 101 ONLY (excluded from Fed)'
                  : 'Excluded from Fed T1 & ON428'}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Automated Filing Notes */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
          <Info className="h-4 w-4 text-indigo-600" />
          Automated Cross-Province Filing Rules Applied
        </div>
        <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
          {cp.notes.map((note, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
