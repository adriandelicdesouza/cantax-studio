import { useState } from 'react';
import { HeartHandshake, Home, PiggyBank, ReceiptText } from 'lucide-react';
import { getTaxTable, type HouseholdInput, type TaxpayerInput } from '../engine';
import { formatCurrency } from '../utils/format';

interface DeductionsCreditsStepProps {
  household: HouseholdInput;
  onUpdateTaxpayer: (who: 'primary' | 'spouse', patch: Partial<TaxpayerInput>) => void;
}

function CurrencyField({
  label,
  value,
  onChange,
  subtitle,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
  subtitle?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-700">{label}</label>
      <div className="relative mt-1">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-slate-400">
          $
        </span>
        <input
          type="number"
          step="any"
          min={0}
          value={value === 0 ? '' : value}
          placeholder="0.00"
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            onChange(Number.isFinite(v) ? Math.max(0, v) : 0);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-7 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
        />
      </div>
      {subtitle && <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>}
    </div>
  );
}

export function DeductionsCreditsStep({
  household,
  onUpdateTaxpayer,
}: DeductionsCreditsStepProps) {
  const [activePerson, setActivePerson] = useState<'primary' | 'spouse'>('primary');
  const who: 'primary' | 'spouse' =
    household.filingMode === 'coupled' ? activePerson : 'primary';
  const tp = who === 'primary' ? household.primary : household.spouse;
  const updateTp = (patch: Partial<TaxpayerInput>) => onUpdateTaxpayer(who, patch);

  const table = getTaxTable(household.taxYear);
  const effectiveRrspCap = Math.min(tp.rrspDeductionLimit, table.federal.rrspDollarLimit);
  const rrspUsedPct =
    effectiveRrspCap > 0 ? Math.min(100, (tp.rrspContribution / effectiveRrspCap) * 100) : 0;

  const effectiveFhsaCap = Math.min(tp.fhsaAnnualRoom, table.federal.fhsaAnnualLimit);
  const fhsaUsedPct =
    effectiveFhsaCap > 0 ? Math.min(100, (tp.fhsaContribution / effectiveFhsaCap) * 100) : 0;

  const hasRegisteredSavings = tp.rrspContribution > 0 || tp.fhsaContribution > 0;
  const hasOtherDeductions =
    tp.childcareExpenses > 0 ||
    tp.movingExpenses > 0 ||
    tp.carryingCharges > 0 ||
    tp.otherDeductions > 0 ||
    (tp.wageLossReplacementContributions ?? 0) > 0;
  const hasCredits =
    tp.eligibleTuition > 0 ||
    tp.medicalExpenses > 0 ||
    tp.charitableDonations > 0 ||
    tp.homeBuyersAmount;

  const [showRegisteredSavings, setShowRegisteredSavings] = useState(hasRegisteredSavings);
  const [showOtherDeductions, setShowOtherDeductions] = useState(hasOtherDeductions);
  const [showCredits, setShowCredits] = useState(hasCredits);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Deductions &amp; Tax Credits</h2>
          <p className="mt-1 text-sm text-slate-600">
            Track registered savings room (RRSP &amp; FHSA), income deductions, and non-refundable
            credits for {household.taxYear}.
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
              {household.primary.name || 'Primary'}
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
              {household.spouse.name || 'Spouse'}
            </button>
          </div>
        )}
      </div>

      {/* Progressive Questionnaire */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="text-xs font-bold tracking-wider text-slate-600 uppercase">
          Deductions &amp; Credits Check
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Select Yes for any situations that apply to reveal the corresponding T1 / TP-1 fields.
        </p>
        <div className="mt-3 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <span className="font-medium text-slate-800">
              1. Did you contribute to an RRSP or FHSA for {household.taxYear}?
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              {(['yes', 'no'] as const).map((ans) => (
                <button
                  key={ans}
                  type="button"
                  onClick={() => setShowRegisteredSavings(ans === 'yes')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                    (ans === 'yes' ? showRegisteredSavings : !showRegisteredSavings)
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ans}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <span className="font-medium text-slate-800">
              2. Did you have childcare, moving, wage-loss replacement, or carrying charge deductions?
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              {(['yes', 'no'] as const).map((ans) => (
                <button
                  key={ans}
                  type="button"
                  onClick={() => setShowOtherDeductions(ans === 'yes')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                    (ans === 'yes' ? showOtherDeductions : !showOtherDeductions)
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ans}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <span className="font-medium text-slate-800">
              3. Did you have tuition, medical expenses, charitable donations, or buy a first home?
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              {(['yes', 'no'] as const).map((ans) => (
                <button
                  key={ans}
                  type="button"
                  onClick={() => setShowCredits(ans === 'yes')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                    (ans === 'yes' ? showCredits : !showCredits)
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ans}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* RRSP & FHSA Trackers */}
      {showRegisteredSavings && (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* RRSP Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PiggyBank className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">RRSP Deduction (Line 20800)</h3>
            </div>
            <span className="text-[11px] font-medium text-slate-500 tabular-nums">
              {household.taxYear} max: {formatCurrency(table.federal.rrspDollarLimit, true)}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <CurrencyField
              label="RRSP Contribution Claimed"
              value={tp.rrspContribution}
              onChange={(v) => updateTp({ rrspContribution: v })}
            />
            <CurrencyField
              label="Personal RRSP Deduction Limit (NOA)"
              value={tp.rrspDeductionLimit}
              onChange={(v) => updateTp({ rrspDeductionLimit: v })}
            />
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-[11px] text-slate-600 tabular-nums">
              <span>Used: {formatCurrency(Math.min(tp.rrspContribution, effectiveRrspCap))}</span>
              <span>
                Remaining: {formatCurrency(Math.max(0, effectiveRrspCap - tp.rrspContribution))}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${rrspUsedPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* FHSA Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Home className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">FHSA Deduction (Line 20805)</h3>
            </div>
            <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
              Annual cap: $8,000
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <CurrencyField
              label="FHSA Contribution Claimed"
              value={tp.fhsaContribution}
              onChange={(v) => updateTp({ fhsaContribution: v })}
            />
            <CurrencyField
              label="Available FHSA Annual Room"
              value={tp.fhsaAnnualRoom}
              onChange={(v) => updateTp({ fhsaAnnualRoom: v })}
              subtitle="Capped at $8,000 annual room ($40,000 lifetime)"
            />
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-[11px] text-slate-600 tabular-nums">
              <span>Used: {formatCurrency(Math.min(tp.fhsaContribution, effectiveFhsaCap))}</span>
              <span>
                Remaining: {formatCurrency(Math.max(0, effectiveFhsaCap - tp.fhsaContribution))}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${fhsaUsedPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Other Deductions */}
      {showOtherDeductions && (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <ReceiptText className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">Other Income Deductions</h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CurrencyField
            label="Child Care Expenses (Line 21400)"
            value={tp.childcareExpenses}
            onChange={(v) => updateTp({ childcareExpenses: v })}
          />
          <CurrencyField
            label="Moving Expenses (Line 21900)"
            value={tp.movingExpenses}
            onChange={(v) => updateTp({ movingExpenses: v })}
          />
          <CurrencyField
            label="Carrying Charges &amp; Investment Interest (Line 22100)"
            value={tp.carryingCharges}
            onChange={(v) => updateTp({ carryingCharges: v })}
          />
          <CurrencyField
            label="Other Deductions (Line 23200)"
            value={tp.otherDeductions}
            onChange={(v) => updateTp({ otherDeductions: v })}
          />
          <CurrencyField
            label="Wage-Loss Replacement Contributions (Line 10100 offset)"
            value={tp.wageLossReplacementContributions ?? 0}
            onChange={(v) => updateTp({ wageLossReplacementContributions: v })}
            subtitle="Employee-paid contributions that reduce taxable employment income"
          />
        </div>
      </div>
      )}

      {/* Non-Refundable Tax Credits */}
      {showCredits && (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <HeartHandshake className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">Non-Refundable Tax Credits</h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <CurrencyField
            label="Eligible Tuition (Fed Line 32300)"
            value={tp.eligibleTuition}
            onChange={(v) => updateTp({ eligibleTuition: v })}
            subtitle={
              tp.residenceProvince === 'ON'
                ? 'Federal credit only (ON discontinued provincial tuition)'
                : 'Federal credit at lowest bracket rate'
            }
          />
          <CurrencyField
            label="Medical Expenses (Line 33099 / QC 381)"
            value={tp.medicalExpenses}
            onChange={(v) => updateTp({ medicalExpenses: v })}
            subtitle={
              tp.residenceProvince === 'QC'
                ? 'QC: 20% over 3% of family net income (no cap)'
                : `Fed/ON: over min(3% net income, ${formatCurrency(table.federal.medicalMaxThreshold, true)})`
            }
          />
          <CurrencyField
            label="Charitable Donations (Line 34900 / QC 395)"
            value={tp.charitableDonations}
            onChange={(v) => updateTp({ charitableDonations: v })}
            subtitle="Pooled automatically in Coupled mode"
          />
        </div>

        <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <input
            type="checkbox"
            checked={tp.homeBuyersAmount}
            onChange={(e) => updateTp({ homeBuyersAmount: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div>
            <div className="text-xs font-semibold text-slate-900">
              First-Time Home Buyers&apos; Amount
            </div>
            <p className="text-[11px] text-slate-600">
              Claims $10,000 federal base (Line 31270)
              {tp.residenceProvince === 'QC' ? ' + $1,400 Quebec Home Buyers’ Credit' : ''}.
            </p>
          </div>
        </label>
      </div>
      )}
    </div>
  );
}
