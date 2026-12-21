import { useState } from 'react';
import { Briefcase, Landmark, Plus, Receipt, Trash2, TrendingUp } from 'lucide-react';
import {
  createEmptyT4,
  type EmploymentProvince,
  type HouseholdInput,
  type T3Slip,
  type T4ASlip,
  type T4Slip,
  type T5008Slip,
  type T5Slip,
  type TaxpayerInput,
} from '../engine';
import { formatCurrency } from '../utils/format';

interface SlipsStepProps {
  household: HouseholdInput;
  onUpdateTaxpayer: (who: 'primary' | 'spouse', patch: Partial<TaxpayerInput>) => void;
}

function NumberInput({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
  hint?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-slate-600">{label}</label>
      <div className="relative mt-1">
        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-slate-400">
          $
        </span>
        <input
          type="number"
          step="any"
          min={0}
          value={value === 0 ? '' : value}
          placeholder="0.00"
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-2.5 pl-6 text-xs text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
        />
      </div>
      {hint && <p className="mt-0.5 text-[10px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function SlipsStep({ household, onUpdateTaxpayer }: SlipsStepProps) {
  const [activePerson, setActivePerson] = useState<'primary' | 'spouse'>('primary');
  const who: 'primary' | 'spouse' =
    household.filingMode === 'coupled' ? activePerson : 'primary';
  const tp = who === 'primary' ? household.primary : household.spouse;

  const updateTp = (patch: Partial<TaxpayerInput>) => onUpdateTaxpayer(who, patch);

  // T4 helpers
  const addT4 = () => {
    const newT4 = createEmptyT4(`t4-${Date.now()}`, tp.residenceProvince);
    updateTp({ t4Slips: [...tp.t4Slips, newT4] });
  };
  const updateT4 = (id: string, patch: Partial<T4Slip>) => {
    updateTp({
      t4Slips: tp.t4Slips.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };
  const removeT4 = (id: string) => {
    updateTp({ t4Slips: tp.t4Slips.filter((s) => s.id !== id) });
  };

  // T4A helpers
  const addT4A = () => {
    const slip: T4ASlip = {
      id: `t4a-${Date.now()}`,
      payerName: '',
      provinceOfPayer: tp.residenceProvince,
      box16_pension: 0,
      box20_selfEmployedCommissions: 0,
      box22_incomeTaxDeducted: 0,
      box28_otherIncome: 0,
      box48_feesForServices: 0,
      rl1BoxE_quebecTaxDeducted: 0,
    };
    updateTp({ t4aSlips: [...tp.t4aSlips, slip] });
  };
  const updateT4A = (id: string, patch: Partial<T4ASlip>) => {
    updateTp({
      t4aSlips: tp.t4aSlips.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };
  const removeT4A = (id: string) => {
    updateTp({ t4aSlips: tp.t4aSlips.filter((s) => s.id !== id) });
  };

  // T5 helpers
  const addT5 = () => {
    const slip: T5Slip = {
      id: `t5-${Date.now()}`,
      payerName: '',
      box13_interest: 0,
      box24_actualEligibleDividends: 0,
      box10_actualNonEligibleDividends: 0,
      box15_foreignIncome: 0,
      box16_foreignTaxPaid: 0,
    };
    updateTp({ t5Slips: [...tp.t5Slips, slip] });
  };
  const updateT5 = (id: string, patch: Partial<T5Slip>) => {
    updateTp({
      t5Slips: tp.t5Slips.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };
  const removeT5 = (id: string) => {
    updateTp({ t5Slips: tp.t5Slips.filter((s) => s.id !== id) });
  };

  // T3 helpers
  const addT3 = () => {
    const slip: T3Slip = {
      id: `t3-${Date.now()}`,
      trustName: '',
      box21_capitalGains: 0,
      box26_otherIncome: 0,
      box49_actualEligibleDividends: 0,
      box23_actualNonEligibleDividends: 0,
      box25_foreignNonBusinessIncome: 0,
      box34_foreignNonBusinessTax: 0,
    };
    updateTp({ t3Slips: [...tp.t3Slips, slip] });
  };
  const updateT3 = (id: string, patch: Partial<T3Slip>) => {
    updateTp({
      t3Slips: tp.t3Slips.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };
  const removeT3 = (id: string) => {
    updateTp({ t3Slips: tp.t3Slips.filter((s) => s.id !== id) });
  };

  // T5008 helpers
  const addT5008 = () => {
    const slip: T5008Slip = {
      id: `t5008-${Date.now()}`,
      securityName: '',
      box20_costBase: 0,
      box21_proceeds: 0,
      outlaysExpenses: 0,
    };
    updateTp({ t5008Slips: [...tp.t5008Slips, slip] });
  };
  const updateT5008 = (id: string, patch: Partial<T5008Slip>) => {
    updateTp({
      t5008Slips: tp.t5008Slips.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };
  const removeT5008 = (id: string) => {
    updateTp({ t5008Slips: tp.t5008Slips.filter((s) => s.id !== id) });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Income Tax Slips</h2>
          <p className="mt-1 text-sm text-slate-600">
            Enter T4 (+ linked Revenu Québec RL-1), T4A, T5, T3, and T5008 slips. Dividends and
            capital gains update live.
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

      {/* T4 + Linked RL-1 Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              T4 Employment &amp; Linked RL-1 ({tp.t4Slips.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={addT4}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add T4 Slip
          </button>
        </div>

        {tp.t4Slips.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500">
            No T4 employment slips added. Click &ldquo;Add T4 Slip&rdquo; if you had employment
            income in {household.taxYear}.
          </div>
        ) : (
          tp.t4Slips.map((slip, idx) => {
            const showRL1 = slip.provinceOfEmployment === 'QC' || slip.hasRL1;
            return (
              <div
                key={slip.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                      T4 #{idx + 1}
                    </span>
                    <input
                      type="text"
                      value={slip.employerName}
                      onChange={(e) => updateT4(slip.id, { employerName: e.target.value })}
                      placeholder="Employer name"
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    <select
                      aria-label="Province of employment"
                      value={slip.provinceOfEmployment}
                      onChange={(e) => {
                        const prov = e.target.value as EmploymentProvince;
                        updateT4(slip.id, {
                          provinceOfEmployment: prov,
                          hasRL1: prov === 'QC' ? true : slip.hasRL1,
                        });
                      }}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="ON">Box 10: ON</option>
                      <option value="QC">Box 10: QC</option>
                      <option value="OTHER">Box 10: Other</option>
                    </select>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={showRL1}
                        onChange={(e) => updateT4(slip.id, { hasRL1: e.target.checked })}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      Linked RL-1
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeT4(slip.id)}
                    aria-label="Delete T4 slip"
                    className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  <NumberInput
                    label="Box 14 · Employment Income"
                    value={slip.box14_employmentIncome}
                    onChange={(v) => updateT4(slip.id, { box14_employmentIncome: v })}
                  />
                  <NumberInput
                    label="Box 22 · Income Tax Deducted"
                    value={slip.box22_incomeTaxDeducted}
                    onChange={(v) => updateT4(slip.id, { box22_incomeTaxDeducted: v })}
                  />
                  <NumberInput
                    label="Box 16 · CPP"
                    value={slip.box16_cpp}
                    onChange={(v) => updateT4(slip.id, { box16_cpp: v })}
                  />
                  <NumberInput
                    label="Box 16A · CPP2"
                    value={slip.box16A_cpp2}
                    onChange={(v) => updateT4(slip.id, { box16A_cpp2: v })}
                  />
                  <NumberInput
                    label="Box 17 · QPP"
                    value={slip.box17_qpp}
                    onChange={(v) => updateT4(slip.id, { box17_qpp: v })}
                  />
                  <NumberInput
                    label="Box 17A · QPP2"
                    value={slip.box17A_qpp2}
                    onChange={(v) => updateT4(slip.id, { box17A_qpp2: v })}
                  />
                  <NumberInput
                    label="Box 18 · EI Premiums"
                    value={slip.box18_ei}
                    onChange={(v) => updateT4(slip.id, { box18_ei: v })}
                  />
                  <NumberInput
                    label="Box 55 · QPIP"
                    value={slip.box55_qpip}
                    onChange={(v) => updateT4(slip.id, { box55_qpip: v })}
                  />
                  <NumberInput
                    label="Box 56 · QPIP Insurable"
                    value={slip.box56_qpipInsurableEarnings}
                    onChange={(v) => updateT4(slip.id, { box56_qpipInsurableEarnings: v })}
                  />
                  <NumberInput
                    label="Box 24 · EI Insurable"
                    value={slip.box24_eiInsurableEarnings}
                    onChange={(v) => updateT4(slip.id, { box24_eiInsurableEarnings: v })}
                  />
                  <NumberInput
                    label="Box 26 · CPP/QPP Pensionable"
                    value={slip.box26_cppQppPensionableEarnings}
                    onChange={(v) => updateT4(slip.id, { box26_cppQppPensionableEarnings: v })}
                  />
                  <NumberInput
                    label="Box 20 · RPP Contributions"
                    value={slip.box20_rpp}
                    onChange={(v) => updateT4(slip.id, { box20_rpp: v })}
                  />
                  <NumberInput
                    label="Box 44 · Union Dues"
                    value={slip.box44_unionDues}
                    onChange={(v) => updateT4(slip.id, { box44_unionDues: v })}
                  />
                </div>

                {showRL1 && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-900">
                        Revenu Québec RL-1 Slip Fields
                      </span>
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Box J is taxable on QC TP-1 Line 101 ONLY
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      <NumberInput
                        label="Box A · Employment Income"
                        value={slip.rl1BoxA_employmentIncome}
                        onChange={(v) => updateT4(slip.id, { rl1BoxA_employmentIncome: v })}
                      />
                      <NumberInput
                        label="Box E · QC Tax Deducted"
                        value={slip.rl1BoxE_quebecTaxDeducted}
                        onChange={(v) => updateT4(slip.id, { rl1BoxE_quebecTaxDeducted: v })}
                      />
                      <NumberInput
                        label="Box B.A · QPP"
                        value={slip.rl1BoxBA_qpp}
                        onChange={(v) => updateT4(slip.id, { rl1BoxBA_qpp: v })}
                      />
                      <NumberInput
                        label="Box B.B · QPP2"
                        value={slip.rl1BoxBB_qpp2}
                        onChange={(v) => updateT4(slip.id, { rl1BoxBB_qpp2: v })}
                      />
                      <NumberInput
                        label="Box C · EI Premiums"
                        value={slip.rl1BoxC_ei}
                        onChange={(v) => updateT4(slip.id, { rl1BoxC_ei: v })}
                      />
                      <NumberInput
                        label="Box H · QPIP Premiums"
                        value={slip.rl1BoxH_qpip}
                        onChange={(v) => updateT4(slip.id, { rl1BoxH_qpip: v })}
                      />
                      <NumberInput
                        label="Box J · Private Health Plan"
                        value={slip.rl1BoxJ_privateHealthPlan}
                        onChange={(v) => updateT4(slip.id, { rl1BoxJ_privateHealthPlan: v })}
                        hint="Never added to Fed/ON"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* T4A Pension & Other Income */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              T4A Pension &amp; Other Income ({tp.t4aSlips.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={addT4A}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Plus className="h-3.5 w-3.5" /> Add T4A
          </button>
        </div>

        {tp.t4aSlips.map((slip, idx) => (
          <div key={slip.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                  T4A #{idx + 1}
                </span>
                <input
                  type="text"
                  value={slip.payerName}
                  onChange={(e) => updateT4A(slip.id, { payerName: e.target.value })}
                  placeholder="Payer / pension plan"
                  className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
                <select
                  aria-label="Province of payer"
                  value={slip.provinceOfPayer}
                  onChange={(e) =>
                    updateT4A(slip.id, { provinceOfPayer: e.target.value as EmploymentProvince })
                  }
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
                >
                  <option value="ON">Payer: ON</option>
                  <option value="QC">Payer: QC</option>
                  <option value="OTHER">Payer: Other</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => removeT4A(slip.id)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <NumberInput
                label="Box 16 · Eligible Pension"
                value={slip.box16_pension}
                onChange={(v) => updateT4A(slip.id, { box16_pension: v })}
                hint="Eligible for 65+ pension split"
              />
              <NumberInput
                label="Box 22 · Income Tax Deducted"
                value={slip.box22_incomeTaxDeducted}
                onChange={(v) => updateT4A(slip.id, { box22_incomeTaxDeducted: v })}
              />
              <NumberInput
                label="RL-1 Box E · QC Tax Deducted"
                value={slip.rl1BoxE_quebecTaxDeducted}
                onChange={(v) => updateT4A(slip.id, { rl1BoxE_quebecTaxDeducted: v })}
              />
              <NumberInput
                label="Box 20 · Self-Emp Commissions"
                value={slip.box20_selfEmployedCommissions}
                onChange={(v) => updateT4A(slip.id, { box20_selfEmployedCommissions: v })}
              />
              <NumberInput
                label="Box 28 · Other Income"
                value={slip.box28_otherIncome}
                onChange={(v) => updateT4A(slip.id, { box28_otherIncome: v })}
              />
              <NumberInput
                label="Box 48 · Fees for Services"
                value={slip.box48_feesForServices}
                onChange={(v) => updateT4A(slip.id, { box48_feesForServices: v })}
              />
            </div>
          </div>
        ))}
      </section>

      {/* T5 Investment Income */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              T5 Investment Income ({tp.t5Slips.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={addT5}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Plus className="h-3.5 w-3.5" /> Add T5
          </button>
        </div>

        {tp.t5Slips.map((slip, idx) => {
          const grossElig = slip.box24_actualEligibleDividends * 1.38;
          const grossNonElig = slip.box10_actualNonEligibleDividends * 1.15;
          return (
            <div
              key={slip.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                    T5 #{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={slip.payerName}
                    onChange={(e) => updateT5(slip.id, { payerName: e.target.value })}
                    placeholder="Institution / brokerage"
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeT5(slip.id)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <NumberInput
                  label="Box 13 · Interest"
                  value={slip.box13_interest}
                  onChange={(v) => updateT5(slip.id, { box13_interest: v })}
                />
                <NumberInput
                  label="Box 24 · Actual Eligible Div"
                  value={slip.box24_actualEligibleDividends}
                  onChange={(v) => updateT5(slip.id, { box24_actualEligibleDividends: v })}
                  hint={`Grossed-up (×1.38): ${formatCurrency(grossElig)}`}
                />
                <NumberInput
                  label="Box 10 · Actual Non-Elig Div"
                  value={slip.box10_actualNonEligibleDividends}
                  onChange={(v) => updateT5(slip.id, { box10_actualNonEligibleDividends: v })}
                  hint={`Grossed-up (×1.15): ${formatCurrency(grossNonElig)}`}
                />
                <NumberInput
                  label="Box 15 · Foreign Income"
                  value={slip.box15_foreignIncome}
                  onChange={(v) => updateT5(slip.id, { box15_foreignIncome: v })}
                />
                <NumberInput
                  label="Box 16 · Foreign Tax Paid"
                  value={slip.box16_foreignTaxPaid}
                  onChange={(v) => updateT5(slip.id, { box16_foreignTaxPaid: v })}
                />
              </div>
            </div>
          );
        })}
      </section>

      {/* T3 Trust Allocations */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              T3 Trust Income ({tp.t3Slips.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={addT3}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Plus className="h-3.5 w-3.5" /> Add T3
          </button>
        </div>

        {tp.t3Slips.map((slip, idx) => (
          <div key={slip.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                  T3 #{idx + 1}
                </span>
                <input
                  type="text"
                  value={slip.trustName}
                  onChange={(e) => updateT3(slip.id, { trustName: e.target.value })}
                  placeholder="ETF / Mutual Fund Trust"
                  className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => removeT3(slip.id)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <NumberInput
                label="Box 21 · Capital Gains"
                value={slip.box21_capitalGains}
                onChange={(v) => updateT3(slip.id, { box21_capitalGains: v })}
                hint={`50% taxable: ${formatCurrency(slip.box21_capitalGains * 0.5)}`}
              />
              <NumberInput
                label="Box 26 · Other Income"
                value={slip.box26_otherIncome}
                onChange={(v) => updateT3(slip.id, { box26_otherIncome: v })}
              />
              <NumberInput
                label="Box 49 · Actual Eligible Div"
                value={slip.box49_actualEligibleDividends}
                onChange={(v) => updateT3(slip.id, { box49_actualEligibleDividends: v })}
              />
              <NumberInput
                label="Box 23 · Actual Non-Elig Div"
                value={slip.box23_actualNonEligibleDividends}
                onChange={(v) => updateT3(slip.id, { box23_actualNonEligibleDividends: v })}
              />
              <NumberInput
                label="Box 25 · Foreign Income"
                value={slip.box25_foreignNonBusinessIncome}
                onChange={(v) => updateT3(slip.id, { box25_foreignNonBusinessIncome: v })}
              />
              <NumberInput
                label="Box 34 · Foreign Tax Paid"
                value={slip.box34_foreignNonBusinessTax}
                onChange={(v) => updateT3(slip.id, { box34_foreignNonBusinessTax: v })}
              />
            </div>
          </div>
        ))}
      </section>

      {/* T5008 Securities Transactions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              T5008 Capital Gains &amp; Securities ({tp.t5008Slips.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={addT5008}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Plus className="h-3.5 w-3.5" /> Add T5008
          </button>
        </div>

        {tp.t5008Slips.map((slip, idx) => {
          const gainLoss = slip.box21_proceeds - slip.box20_costBase - slip.outlaysExpenses;
          const taxable = Math.max(0, gainLoss) * 0.5;
          return (
            <div
              key={slip.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                    T5008 #{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={slip.securityName}
                    onChange={(e) => updateT5008(slip.id, { securityName: e.target.value })}
                    placeholder="Ticker / Security name"
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      gainLoss >= 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    Gain/Loss: {formatCurrency(gainLoss)} · 50% Taxable: {formatCurrency(taxable)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeT5008(slip.id)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <NumberInput
                  label="Box 20 · Cost / ACB"
                  value={slip.box20_costBase}
                  onChange={(v) => updateT5008(slip.id, { box20_costBase: v })}
                />
                <NumberInput
                  label="Box 21 · Proceeds"
                  value={slip.box21_proceeds}
                  onChange={(v) => updateT5008(slip.id, { box21_proceeds: v })}
                />
                <NumberInput
                  label="Outlays &amp; Commissions"
                  value={slip.outlaysExpenses}
                  onChange={(v) => updateT5008(slip.id, { outlaysExpenses: v })}
                />
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
