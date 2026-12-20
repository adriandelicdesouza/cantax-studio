import { useMemo, useState } from 'react';
import { BarChart3, Check, Sparkles, Users } from 'lucide-react';
import {
  calculateHouseholdReturn,
  compareMultiYear,
  optimizeHousehold,
  optimizeRrspFhsa,
  round2,
  type HouseholdInput,
  type OptimizationSettings,
  type TaxpayerInput,
} from '../engine';
import { formatCurrency, formatPercent } from '../utils/format';

interface OptimizerStepProps {
  household: HouseholdInput;
  onUpdateTaxpayer: (who: 'primary' | 'spouse', patch: Partial<TaxpayerInput>) => void;
  onApplyOptimization: (opt: OptimizationSettings) => void;
}

export function OptimizerStep({
  household,
  onUpdateTaxpayer,
  onApplyOptimization,
}: OptimizerStepProps) {
  const [simPerson, setSimPerson] = useState<'primary' | 'spouse'>('primary');
  const who: 'primary' | 'spouse' =
    household.filingMode === 'coupled' ? simPerson : 'primary';

  const rrspRec = useMemo(() => optimizeRrspFhsa(household, who), [household, who]);
  const spousalOpt = useMemo(() => optimizeHousehold(household), [household]);
  const multiYear = useMemo(() => compareMultiYear(household), [household]);

  const maxAdditional = round2(rrspRec.fhsaRoomAvailable + rrspRec.rrspRoomAvailable);
  const [simAdditional, setSimAdditional] = useState<number>(0);
  const clampedSim = Math.min(simAdditional, maxAdditional);

  const simPreview = useMemo(() => {
    if (clampedSim <= 0) {
      return { fhsaAdd: 0, rrspAdd: 0, taxSavings: 0, effectiveRate: 0 };
    }
    const fhsaAdd = round2(Math.min(clampedSim, rrspRec.fhsaRoomAvailable));
    const rrspAdd = round2(Math.min(Math.max(0, clampedSim - fhsaAdd), rrspRec.rrspRoomAvailable));
    const baseTax = calculateHouseholdReturn(household).combinedTotalTax;
    const tp = who === 'primary' ? household.primary : household.spouse;
    const nextTp: TaxpayerInput = {
      ...tp,
      fhsaContribution: round2(tp.fhsaContribution + fhsaAdd),
      rrspContribution: round2(tp.rrspContribution + rrspAdd),
    };
    const nextHousehold: HouseholdInput =
      who === 'primary'
        ? { ...household, primary: nextTp }
        : { ...household, spouse: nextTp };
    const simTax = calculateHouseholdReturn(nextHousehold).combinedTotalTax;
    const taxSavings = round2(Math.max(0, baseTax - simTax));
    const effectiveRate = clampedSim > 0 ? round2((taxSavings / clampedSim) * 100) : 0;
    return { fhsaAdd, rrspAdd, taxSavings, effectiveRate };
  }, [clampedSim, household, rrspRec.fhsaRoomAvailable, rrspRec.rrspRoomAvailable, who]);

  const applyContribution = (fhsaAdd: number, rrspAdd: number) => {
    const tp = who === 'primary' ? household.primary : household.spouse;
    onUpdateTaxpayer(who, {
      fhsaContribution: round2(tp.fhsaContribution + fhsaAdd),
      rrspContribution: round2(tp.rrspContribution + rrspAdd),
    });
    setSimAdditional(0);
  };

  const maxCurveSavings = Math.max(1, ...rrspRec.curve.map((c) => c.taxSavings));
  const maxMultiYearTax = Math.max(1, ...multiYear.map((r) => r.totalTax));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Tax Optimizer &amp; 2023–2026 Lab</h2>
        <p className="mt-1 text-sm text-slate-600">
          Simulate FHSA/RRSP bracket-drop sweet spots, optimize coupled household splits, and
          compare statutory changes across 2023–2026.
        </p>
      </div>

      {/* 1. RRSP & FHSA Simulator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              RRSP &amp; FHSA Contribution Simulator
            </h3>
          </div>
          {household.filingMode === 'coupled' && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setSimPerson('primary');
                  setSimAdditional(0);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  who === 'primary' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                {household.primary.name || 'Primary'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimPerson('spouse');
                  setSimAdditional(0);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  who === 'spouse' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                {household.spouse.name || 'Spouse'}
              </button>
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">FHSA Room Left</div>
            <div className="mt-0.5 text-sm font-bold text-emerald-700 tabular-nums">
              {formatCurrency(rrspRec.fhsaRoomAvailable)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">RRSP Room Left</div>
            <div className="mt-0.5 text-sm font-bold text-indigo-700 tabular-nums">
              {formatCurrency(rrspRec.rrspRoomAvailable)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Simulated Savings</div>
            <div className="mt-0.5 text-sm font-bold text-emerald-700 tabular-nums">
              {formatCurrency(simPreview.taxSavings)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Effective Return</div>
            <div className="mt-0.5 text-sm font-bold text-indigo-700 tabular-nums">
              {formatPercent(simPreview.effectiveRate)}
            </div>
          </div>
        </div>

        {maxAdditional > 0 ? (
          <>
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className="text-slate-700">
                  Simulate Additional Contribution (FHSA first, then RRSP):{' '}
                  <span className="text-indigo-700 tabular-nums">
                    {formatCurrency(clampedSim)}
                  </span>
                </span>
                {clampedSim > 0 && (
                  <button
                    type="button"
                    onClick={() => applyContribution(simPreview.fhsaAdd, simPreview.rrspAdd)}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Check className="h-3.5 w-3.5" /> Apply +{formatCurrency(clampedSim, true)}
                  </button>
                )}
              </div>
              <input
                type="range"
                min={0}
                max={maxAdditional}
                step={250}
                value={clampedSim}
                onChange={(e) => setSimAdditional(parseFloat(e.target.value))}
                className="mt-2 w-full accent-indigo-600"
              />
            </div>

            {/* Bracket-drop Sweet Spots */}
            {rrspRec.sweetSpots.length > 0 && (
              <div className="mt-4">
                <div className="text-xs font-semibold text-slate-700">
                  Detected Bracket-Drop Sweet Spots
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {rrspRec.sweetSpots.map((spot) => (
                    <button
                      key={spot.label}
                      type="button"
                      onClick={() => setSimAdditional(spot.totalContribution)}
                      className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-left transition hover:border-indigo-400 hover:bg-indigo-50"
                    >
                      <div className="text-xs font-bold text-indigo-900">{spot.label}</div>
                      <div className="mt-1 text-xs text-slate-700 tabular-nums">
                        +{formatCurrency(spot.totalContribution, true)} → saves{' '}
                        <strong className="text-emerald-700">
                          {formatCurrency(spot.taxSavings)}
                        </strong>
                      </div>
                      <div className="mt-0.5 text-[11px] font-semibold text-indigo-700 tabular-nums">
                        {formatPercent(spot.effectiveRate)} effective tax return
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Savings Curve Bar Chart */}
            {rrspRec.curve.length > 1 && (
              <div className="mt-5">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                  <span>Cumulative Tax Savings Curve (FHSA → RRSP)</span>
                  <span>Max shown: {formatCurrency(maxCurveSavings)}</span>
                </div>
                <div className="mt-2 flex h-32 items-end gap-1 rounded-xl border border-slate-100 bg-slate-50 p-3">
                  {rrspRec.curve.slice(1).map((pt) => {
                    const heightPct = Math.max(4, (pt.taxSavings / maxCurveSavings) * 100);
                    const isSelected = Math.abs(pt.contribution - clampedSim) < 600;
                    return (
                      <button
                        key={pt.contribution}
                        type="button"
                        onClick={() => setSimAdditional(pt.contribution)}
                        title={`+${formatCurrency(pt.contribution, true)}: saves ${formatCurrency(pt.taxSavings)} (${pt.marginalRate}% step rate)`}
                        className="group relative flex h-full flex-1 flex-col justify-end"
                      >
                        <div
                          className={`w-full rounded-t transition-all ${
                            isSelected
                              ? 'bg-emerald-500'
                              : 'bg-indigo-500/80 group-hover:bg-indigo-600'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            No remaining FHSA or RRSP room available for simulation. Increase deduction room in
            Deductions &amp; Credits to simulate additional contributions.
          </p>
        )}
      </section>

      {/* 2. Spousal Optimizer */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Coupled Household &amp; Pension Split Optimizer
            </h3>
          </div>
          {household.filingMode === 'coupled' && spousalOpt.savings > 0 && (
            <button
              type="button"
              onClick={() => onApplyOptimization(spousalOpt.recommended)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Apply Optimal Strategy (Save {formatCurrency(spousalOpt.savings)})
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Current Combined Tax</div>
            <div className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
              {formatCurrency(spousalOpt.currentTax)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Optimized Combined Tax</div>
            <div className="mt-0.5 text-base font-bold text-indigo-700 tabular-nums">
              {formatCurrency(spousalOpt.optimizedTax)}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3">
            <div className="text-[11px] text-emerald-700">Potential Tax Savings</div>
            <div className="mt-0.5 text-base font-bold text-emerald-700 tabular-nums">
              {formatCurrency(spousalOpt.savings)}
            </div>
          </div>
        </div>

        <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
          {spousalOpt.explanations.map((exp, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span>{exp}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. Multi-Year 2023–2026 Comparison */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">
            2023–2026 Multi-Year Statutory Comparison
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Re-runs your exact slips under each year&apos;s indexed brackets, federal lowest-rate cut
          (15% → 14.5% → 14%), CPP2/QPP2 ceilings, and 2026 QPP/QPIP updates.
        </p>

        {/* Visual Comparison Bars */}
        <div className="mt-4 grid grid-cols-4 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4">
          {multiYear.map((row) => {
            const pct = Math.max(10, (row.totalTax / maxMultiYearTax) * 100);
            const active = row.taxYear === household.taxYear;
            return (
              <div key={row.taxYear} className="flex flex-col items-center">
                <span className="text-[11px] font-semibold text-slate-700 tabular-nums">
                  {formatCurrency(row.totalTax, true)}
                </span>
                <div className="mt-2 flex h-24 w-full max-w-[56px] items-end rounded-md bg-slate-200/70 p-1">
                  <div
                    className={`w-full rounded-sm transition-all ${
                      active ? 'bg-indigo-600' : 'bg-slate-400'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span
                  className={`mt-1.5 text-xs font-bold tabular-nums ${
                    active ? 'text-indigo-700' : 'text-slate-600'
                  }`}
                >
                  {row.taxYear}
                </span>
              </div>
            );
          })}
        </div>

        {/* Comparison Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                <th className="py-2 pr-3">Year</th>
                <th className="py-2 pr-3 text-right">Federal</th>
                <th className="py-2 pr-3 text-right">Provincial</th>
                <th className="py-2 pr-3 text-right">Total Tax</th>
                <th className="py-2 pr-3 text-right">Eff. / Marg.</th>
                <th className="py-2">Statutory Delta Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {multiYear.map((row) => (
                <tr
                  key={row.taxYear}
                  className={row.taxYear === household.taxYear ? 'bg-indigo-50/50 font-medium' : ''}
                >
                  <td className="py-2.5 pr-3 font-bold text-slate-900 tabular-nums">
                    {row.taxYear}
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">
                    {formatCurrency(row.federalTax)}
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">
                    {formatCurrency(row.provincialTax)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-bold text-slate-900 tabular-nums">
                    {formatCurrency(row.totalTax)}
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">
                    {formatPercent(row.effectiveRate)} / {formatPercent(row.marginalRate)}
                  </td>
                  <td className="py-2.5 text-slate-600">{row.payrollDeltaNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
