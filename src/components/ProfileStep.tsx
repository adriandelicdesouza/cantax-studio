import { Info, MapPin } from 'lucide-react';
import {
  getTaxpayerNameParts,
  type HouseholdInput,
  type MaritalStatus,
  type Province,
  type TaxpayerInput,
} from '../engine';

interface ProfileStepProps {
  household: HouseholdInput;
  onUpdateTaxpayer: (who: 'primary' | 'spouse', patch: Partial<TaxpayerInput>) => void;
}

const MARITAL_OPTIONS: { value: MaritalStatus; label: string }[] = [
  { value: 'single', label: 'Single' },
  { value: 'married', label: 'Married' },
  { value: 'common_law', label: 'Common-Law' },
  { value: 'separated', label: 'Separated' },
  { value: 'divorced', label: 'Divorced' },
  { value: 'widowed', label: 'Widowed' },
];

function TaxpayerProfileCard({
  title,
  taxpayer,
  taxYear,
  onChange,
}: {
  title: string;
  taxpayer: TaxpayerInput;
  taxYear: number;
  onChange: (patch: Partial<TaxpayerInput>) => void;
}) {
  const hasValidBirthYear = taxpayer.birthYear >= 1900 && taxpayer.birthYear <= taxYear;
  const age = hasValidBirthYear ? taxYear - taxpayer.birthYear : 0;
  const nameParts = getTaxpayerNameParts(taxpayer);

  const selectProvince = (prov: Province) => onChange({ residenceProvince: prov });

  const updateNamePart = (field: 'firstName' | 'middleName' | 'lastName', val: string) => {
    const nextFirst = field === 'firstName' ? val : (taxpayer.firstName ?? nameParts.first);
    const nextMiddle = field === 'middleName' ? val : (taxpayer.middleName ?? nameParts.middle);
    const nextLast = field === 'lastName' ? val : (taxpayer.lastName ?? nameParts.last);
    const fullName = [nextFirst.trim(), nextMiddle.trim(), nextLast.trim()]
      .filter(Boolean)
      .join(' ');
    onChange({
      firstName: nextFirst,
      middleName: nextMiddle,
      lastName: nextLast,
      name: fullName,
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 tabular-nums">
          {hasValidBirthYear
            ? `Age ${age} in ${taxYear}${age >= 65 ? ' · Senior (65+)' : ''}`
            : 'Birth year not set'}
        </span>
      </div>

      {/* Province of Residence on Dec 31 */}
      <div className="mt-4">
        <label className="block text-xs font-semibold text-slate-700">
          Province of Residence on December 31, {taxYear}
        </label>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => selectProvince('ON')}
            className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
              taxpayer.residenceProvince === 'ON'
                ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <MapPin
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                taxpayer.residenceProvince === 'ON' ? 'text-indigo-600' : 'text-slate-400'
              }`}
            />
            <div>
              <div className="text-sm font-semibold text-slate-900">Ontario (ON)</div>
              <p className="mt-0.5 text-xs text-slate-600">
                Single CRA T1 + Form ON428 return (includes Surtax &amp; OHP)
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectProvince('QC')}
            className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
              taxpayer.residenceProvince === 'QC'
                ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <MapPin
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                taxpayer.residenceProvince === 'QC' ? 'text-indigo-600' : 'text-slate-400'
              }`}
            />
            <div>
              <div className="text-sm font-semibold text-slate-900">Quebec (QC)</div>
              <p className="mt-0.5 text-xs text-slate-600">
                Dual filing: CRA T1 (16.5% abatement) + Revenu Québec TP-1
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Personal Name Fields (Explicit First / Middle / Last for CRA & RQ PDFs) */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-slate-700">First Name</label>
          <input
            type="text"
            value={taxpayer.firstName ?? nameParts.first}
            onChange={(e) => updateNamePart('firstName', e.target.value)}
            placeholder="e.g. Adrian"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Middle Name(s) / Initial
          </label>
          <input
            type="text"
            value={taxpayer.middleName ?? nameParts.middle}
            onChange={(e) => updateNamePart('middleName', e.target.value)}
            placeholder="Optional"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Last Name / Surname
          </label>
          <input
            type="text"
            value={taxpayer.lastName ?? nameParts.last}
            onChange={(e) => updateNamePart('lastName', e.target.value)}
            placeholder="e.g. Delic de Souza"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Birth Year & Marital Status */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-700">Birth Year</label>
          <input
            type="number"
            min={1900}
            max={taxYear}
            value={taxpayer.birthYear === 0 ? '' : taxpayer.birthYear}
            placeholder="e.g. 1995"
            onChange={(e) => {
              if (e.target.value === '') {
                onChange({ birthYear: 0 });
                return;
              }
              const v = parseInt(e.target.value, 10);
              if (Number.isFinite(v)) onChange({ birthYear: v });
            }}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Marital Status</label>
          <select
            value={taxpayer.maritalStatus}
            onChange={(e) => onChange({ maritalStatus: e.target.value as MaritalStatus })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          >
            {MARITAL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

export function ProfileStep({ household, onUpdateTaxpayer }: ProfileStepProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Taxpayer Profile &amp; Residency</h2>
        <p className="mt-1 text-sm text-slate-600">
          Your December 31 province of residence determines which tax agencies you file with and which
          provincial brackets apply — regardless of where your employer is located.
        </p>
      </div>

      {/* Dec 31 Residency Rule Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs text-indigo-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <div className="space-y-1">
          <div className="font-semibold">Canadian December 31 Residency Rule</div>
          <p className="leading-relaxed text-indigo-800">
            <strong>Live in QC, work in ON:</strong> You still file both a CRA T1 and Revenu Québec
            TP-1, and transfer up to 45% of Ontario Box 22 tax withheld via Line 43800 ↔ TP-1 Line
            454. <strong>Live in ON, work in QC:</strong> You file CRA T1 + ON428 only, claim RL-1
            Box E on CRA Line 43700, and get excess QPP refunded on Form RC381.
          </p>
        </div>
      </div>

      <TaxpayerProfileCard
        title="Primary Taxpayer"
        taxpayer={household.primary}
        taxYear={household.taxYear}
        onChange={(patch) => onUpdateTaxpayer('primary', patch)}
      />

      {household.filingMode === 'coupled' && (
        <TaxpayerProfileCard
          title="Spouse / Common-Law Partner"
          taxpayer={household.spouse}
          taxYear={household.taxYear}
          onChange={(patch) => onUpdateTaxpayer('spouse', patch)}
        />
      )}
    </div>
  );
}
