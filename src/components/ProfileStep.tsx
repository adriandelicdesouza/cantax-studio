import { useState } from 'react';
import { ChevronDown, ChevronRight, Info, MapPin, Users } from 'lucide-react';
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
  onSwitchToCoupled?: () => void;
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
  filingMode,
  onSwitchToCoupled,
  onChange,
}: {
  title: string;
  taxpayer: TaxpayerInput;
  taxYear: number;
  filingMode?: 'individual' | 'coupled';
  onSwitchToCoupled?: () => void;
  onChange: (patch: Partial<TaxpayerInput>) => void;
}) {
  const hasValidBirthYear = taxpayer.birthYear >= 1900 && taxpayer.birthYear <= taxYear;
  const age = hasValidBirthYear ? taxYear - taxpayer.birthYear : 0;
  const nameParts = getTaxpayerNameParts(taxpayer);
  const hasAddressOrId = Boolean(
    taxpayer.mailingAddress?.trim() ||
      taxpayer.city?.trim() ||
      taxpayer.postalCode?.trim() ||
      taxpayer.sin?.trim()
  );
  const hasAlternateMail = Boolean(
    taxpayer.poBox?.trim() ||
      taxpayer.rr?.trim() ||
      (taxpayer.mailingProvince?.trim() &&
        taxpayer.mailingProvince.trim() !== taxpayer.residenceProvince)
  );
  const [showMailingSection, setShowMailingSection] = useState(hasAddressOrId);
  const [showAlternateMail, setShowAlternateMail] = useState(hasAlternateMail);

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
          <label className="block text-xs font-medium text-slate-700">
            First Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={taxpayer.firstName ?? nameParts.first}
            onChange={(e) => updateNamePart('firstName', e.target.value)}
            placeholder="First name"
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
            Last Name / Surname <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={taxpayer.lastName ?? nameParts.last}
            onChange={(e) => updateNamePart('lastName', e.target.value)}
            placeholder="Last name"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Date of Birth, Marital Status & Correspondence Language */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-slate-700">
            Date of Birth (YYYY / MM / DD)
          </label>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            <input
              type="number"
              aria-label="Birth Year"
              min={1900}
              max={taxYear}
              value={taxpayer.birthYear === 0 ? '' : taxpayer.birthYear}
              placeholder="YYYY"
              onChange={(e) => {
                if (e.target.value === '') {
                  onChange({ birthYear: 0 });
                  return;
                }
                const v = parseInt(e.target.value, 10);
                if (Number.isFinite(v)) onChange({ birthYear: v });
              }}
              className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              aria-label="Birth Month"
              min={1}
              max={12}
              value={taxpayer.birthMonth ?? ''}
              placeholder="MM"
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                onChange({ birthMonth: Number.isFinite(v) ? v : undefined });
              }}
              className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              aria-label="Birth Day"
              min={1}
              max={31}
              value={taxpayer.birthDay ?? ''}
              placeholder="DD"
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                onChange({ birthDay: Number.isFinite(v) ? v : undefined });
              }}
              className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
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

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Language of Correspondence
          </label>
          <select
            value={taxpayer.language ?? 'en'}
            onChange={(e) => onChange({ language: e.target.value as 'en' | 'fr' })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          >
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </div>
      </div>

      {/* Adaptive T1 Follow-ups */}
      {filingMode === 'individual' &&
        (taxpayer.maritalStatus === 'married' || taxpayer.maritalStatus === 'common_law') &&
        onSwitchToCoupled && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-950">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-indigo-600" />
              <span>
                You selected <strong>{taxpayer.maritalStatus === 'common_law' ? 'Common-Law' : 'Married'}</strong> — want to include your
                spouse&apos;s return for pension splitting &amp; credit optimization?
              </span>
            </div>
            <button
              type="button"
              onClick={onSwitchToCoupled}
              className="rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-indigo-700"
            >
              Switch to Coupled Filing
            </button>
          </div>
        )}

      {/* Adaptive T1 Mailing Address & Identification Disclosure */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => setShowMailingSection((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-left transition hover:bg-slate-100/80"
        >
          <div>
            <div className="text-xs font-bold text-slate-800">
              Exporting Official CRA T1 / Revenu Québec TP-1 PDFs?
            </div>
            <div className="text-[11px] text-slate-500">
              {showMailingSection
                ? 'Mailing address, contact, and SIN fields shown below (optional for estimates).'
                : 'Click to open mailing address, postal code, and optional SIN fields for PDF stamping.'}
            </div>
          </div>
          {showMailingSection ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
          )}
        </button>

        {showMailingSection && (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-medium text-slate-600">
                  Mailing Address (Apt - Number, Street)
                </label>
                <input
                  type="text"
                  value={taxpayer.mailingAddress ?? ''}
                  onChange={(e) => onChange({ mailingAddress: e.target.value })}
                  placeholder="e.g. 250 Yonge St, Unit 4"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600">City</label>
                <input
                  type="text"
                  value={taxpayer.city ?? ''}
                  onChange={(e) => onChange({ city: e.target.value })}
                  placeholder="City"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600">Postal Code</label>
                <input
                  type="text"
                  value={taxpayer.postalCode ?? ''}
                  onChange={(e) => onChange({ postalCode: e.target.value.toUpperCase().slice(0, 7) })}
                  placeholder="A1A 1A1"
                  maxLength={7}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 uppercase tabular-nums focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600">Email Address</label>
                <input
                  type="email"
                  value={taxpayer.email ?? ''}
                  onChange={(e) => onChange({ email: e.target.value })}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600">Telephone Number</label>
                <input
                  type="tel"
                  value={taxpayer.phone ?? ''}
                  onChange={(e) => onChange({ phone: e.target.value })}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600">
                  SIN (Optional · Local Only)
                </label>
                <input
                  type="text"
                  value={taxpayer.sin ?? ''}
                  onChange={(e) => onChange({ sin: e.target.value.replace(/[^\d\s-]/g, '').slice(0, 11) })}
                  placeholder="000-000-000"
                  maxLength={11}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={showAlternateMail}
                onChange={(e) => setShowAlternateMail(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              I use a PO Box, Rural Route (RR), or mailing address in a different province
            </label>

            {showAlternateMail && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">PO Box</label>
                  <input
                    type="text"
                    value={taxpayer.poBox ?? ''}
                    onChange={(e) => onChange({ poBox: e.target.value })}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">RR</label>
                  <input
                    type="text"
                    value={taxpayer.rr ?? ''}
                    onChange={(e) => onChange({ rr: e.target.value })}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">Prov./Terr.</label>
                  <input
                    type="text"
                    value={taxpayer.mailingProvince ?? ''}
                    onChange={(e) => onChange({ mailingProvince: e.target.value.toUpperCase().slice(0, 2) })}
                    placeholder={taxpayer.residenceProvince}
                    maxLength={2}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 uppercase focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Comprehensive CRA T1 General Questionnaire (Pages 1-2, Dynamic Follow-ups) */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="text-xs font-bold tracking-wider text-slate-600 uppercase">
          CRA T1 General Questionnaire (Pages 1–2) <span className="text-rose-500">*</span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Answer all items below to continue. Answering Yes reveals any required follow-up dates,
          declarations, or forms.
        </p>

        <div className="mt-3 space-y-2.5 text-xs">
          {/* 1. Canadian Citizen -> Elections Canada */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                1. Are you a Canadian citizen?
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {(['yes', 'no'] as const).map((ans) => {
                  const active =
                    ans === 'yes'
                      ? taxpayer.canadianCitizen === true
                      : taxpayer.canadianCitizen === false;
                  return (
                    <button
                      key={ans}
                      type="button"
                      onClick={() =>
                        onChange({
                          canadianCitizen: ans === 'yes',
                          electionsCanadaConsent:
                            ans === 'no' ? false : taxpayer.electionsCanadaConsent,
                        })
                      }
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                        active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ans}
                    </button>
                  );
                })}
              </div>
            </div>
            {taxpayer.canadianCitizen === true && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 text-[11px] text-slate-700">
                <span>
                  Authorize CRA to share your name, address &amp; DOB with{' '}
                  <strong>Elections Canada</strong>?
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                  {(['yes', 'no'] as const).map((ans) => {
                    const active =
                      ans === 'yes'
                        ? taxpayer.electionsCanadaConsent === true
                        : taxpayer.electionsCanadaConsent === false;
                    return (
                      <button
                        key={ans}
                        type="button"
                        onClick={() => onChange({ electionsCanadaConsent: ans === 'yes' })}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize transition ${
                          active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {ans}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Marital status changed -> Date of change */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                2. Did your marital status change during {taxYear}?
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {(['yes', 'no'] as const).map((ans) => {
                  const active =
                    ans === 'yes'
                      ? taxpayer.maritalStatusChanged === true
                      : taxpayer.maritalStatusChanged === false;
                  return (
                    <button
                      key={ans}
                      type="button"
                      onClick={() => onChange({ maritalStatusChanged: ans === 'yes' })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                        active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ans}
                    </button>
                  );
                })}
              </div>
            </div>
            {taxpayer.maritalStatusChanged === true && (
              <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-2.5">
                <label className="text-[11px] font-medium text-slate-700">
                  Date of change (YYYY-MM-DD):
                </label>
                <input
                  type="date"
                  value={taxpayer.maritalStatusChangeDate ?? ''}
                  onChange={(e) => onChange({ maritalStatusChangeDate: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* 3. Became or ceased to be a resident of Canada */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                3. Did you become or cease to be a resident of Canada in {taxYear}?
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {(['yes', 'no'] as const).map((ans) => {
                  const active =
                    ans === 'yes'
                      ? taxpayer.residencyStatusChanged === true
                      : taxpayer.residencyStatusChanged === false;
                  return (
                    <button
                      key={ans}
                      type="button"
                      onClick={() => onChange({ residencyStatusChanged: ans === 'yes' })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                        active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ans}
                    </button>
                  );
                })}
              </div>
            </div>
            {taxpayer.residencyStatusChanged === true && (
              <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-2.5 text-[11px]">
                <select
                  value={taxpayer.residencyChangeType ?? 'immigrated'}
                  onChange={(e) =>
                    onChange({
                      residencyChangeType: e.target.value as 'immigrated' | 'emigrated',
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="immigrated">Entry date (Immigrated to Canada)</option>
                  <option value="emigrated">Departure date (Emigrated from Canada)</option>
                </select>
                <input
                  type="date"
                  value={taxpayer.residencyChangeDate ?? ''}
                  onChange={(e) => onChange({ residencyChangeDate: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* 4. Current province different from Dec 31 province */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                4. Is your current province/territory different from Dec 31 ({taxpayer.residenceProvince})?
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {(['yes', 'no'] as const).map((ans) => {
                  const hasDiff =
                    Boolean(taxpayer.currentProvince?.trim()) &&
                    taxpayer.currentProvince !== taxpayer.residenceProvince;
                  const active = ans === 'yes' ? hasDiff : !hasDiff;
                  return (
                    <button
                      key={ans}
                      type="button"
                      onClick={() =>
                        onChange({
                          currentProvince:
                            ans === 'yes'
                              ? taxpayer.residenceProvince === 'ON'
                                ? 'QC'
                                : 'ON'
                              : taxpayer.residenceProvince,
                        })
                      }
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                        active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ans}
                    </button>
                  );
                })}
              </div>
            </div>
            {Boolean(taxpayer.currentProvince?.trim()) &&
              taxpayer.currentProvince !== taxpayer.residenceProvince && (
                <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-2.5">
                  <label className="text-[11px] font-medium text-slate-700">
                    Current Province / Territory:
                  </label>
                  <input
                    type="text"
                    value={taxpayer.currentProvince ?? ''}
                    onChange={(e) =>
                      onChange({ currentProvince: e.target.value.toUpperCase().slice(0, 2) })
                    }
                    maxLength={2}
                    placeholder="e.g. BC"
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 uppercase focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}
          </div>

          {/* 5. Foreign Property > $100,000 CAD (Form T1135) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                5. Did you own specified foreign property costing over $100,000 CAD in {taxYear}?
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {(['yes', 'no'] as const).map((ans) => {
                  const active =
                    ans === 'yes'
                      ? taxpayer.foreignPropertyOver100k === true
                      : taxpayer.foreignPropertyOver100k === false;
                  return (
                    <button
                      key={ans}
                      type="button"
                      onClick={() => onChange({ foreignPropertyOver100k: ans === 'yes' })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                        active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ans}
                    </button>
                  );
                })}
              </div>
            </div>
            {taxpayer.foreignPropertyOver100k === true && (
              <p className="mt-2 border-t border-slate-200/80 pt-2 text-[11px] text-amber-800">
                <strong>Form T1135 Required:</strong> You must file a Foreign Income Verification
                Statement (T1135) with the CRA by your filing deadline.
              </p>
            )}
          </div>

          {/* 6. Sold Principal Residence (Schedule 3 / T2091) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                6. Did you sell or dispose of your principal residence in {taxYear}?
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {(['yes', 'no'] as const).map((ans) => {
                  const active =
                    ans === 'yes'
                      ? taxpayer.soldPrincipalResidence === true
                      : taxpayer.soldPrincipalResidence === false;
                  return (
                    <button
                      key={ans}
                      type="button"
                      onClick={() => onChange({ soldPrincipalResidence: ans === 'yes' })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                        active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ans}
                    </button>
                  );
                })}
              </div>
            </div>
            {taxpayer.soldPrincipalResidence === true && (
              <p className="mt-2 border-t border-slate-200/80 pt-2 text-[11px] text-amber-800">
                <strong>Schedule 3 &amp; Form T2091:</strong> Report the year of acquisition,
                proceeds, and property address on Schedule 3 (and TP-274 if filing in Québec) to
                claim the principal residence exemption.
              </p>
            )}
          </div>

          {/* 7. Deceased Taxpayer */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                7. Are you filing a final return for a deceased person?
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {(['yes', 'no'] as const).map((ans) => {
                  const active =
                    ans === 'yes'
                      ? taxpayer.deceasedTaxpayer === true
                      : taxpayer.deceasedTaxpayer === false;
                  return (
                    <button
                      key={ans}
                      type="button"
                      onClick={() => onChange({ deceasedTaxpayer: ans === 'yes' })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                        active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ans}
                    </button>
                  );
                })}
              </div>
            </div>
            {taxpayer.deceasedTaxpayer === true && (
              <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-2.5">
                <label className="text-[11px] font-medium text-slate-700">
                  Date of death (YYYY-MM-DD):
                </label>
                <input
                  type="date"
                  value={taxpayer.deceasedDate ?? ''}
                  onChange={(e) => onChange({ deceasedDate: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* 8. CRA Online Mail */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                8. Register for CRA Online Mail email notifications?
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {(['yes', 'no'] as const).map((ans) => {
                  const active =
                    ans === 'yes'
                      ? taxpayer.craOnlineMail === true
                      : taxpayer.craOnlineMail === false;
                  return (
                    <button
                      key={ans}
                      type="button"
                      onClick={() => {
                        onChange({ craOnlineMail: ans === 'yes' });
                        if (ans === 'yes' && !showMailingSection) setShowMailingSection(true);
                      }}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                        active ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ans}
                    </button>
                  );
                })}
              </div>
            </div>
            {taxpayer.craOnlineMail === true && !taxpayer.email?.trim() && (
              <p className="mt-2 border-t border-slate-200/80 pt-2 text-[11px] text-indigo-800">
                Enter your <strong>Email Address</strong> in the identification section above to
                receive CRA My Account email notifications.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileStep({ household, onUpdateTaxpayer, onSwitchToCoupled }: ProfileStepProps) {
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
        filingMode={household.filingMode}
        onSwitchToCoupled={onSwitchToCoupled}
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
