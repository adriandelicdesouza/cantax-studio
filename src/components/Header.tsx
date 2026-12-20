import { useRef } from 'react';
import {
  Calculator,
  Download,
  HelpCircle,
  Printer,
  RotateCcw,
  ShieldCheck,
  Upload,
  User,
  Users,
} from 'lucide-react';
import { PRESETS, TAX_YEARS, type HouseholdInput, type TaxYear } from '../engine';

interface HeaderProps {
  household: HouseholdInput;
  selectedPresetId: string;
  onChangeTaxYear: (year: TaxYear) => void;
  onChangeFilingMode: (mode: 'individual' | 'coupled') => void;
  onSelectPreset: (presetId: string) => void;
  onResetBlank: () => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onPrint: () => void;
  onOpenPrivacyInfo: () => void;
}

export function Header({
  household,
  selectedPresetId,
  onChangeTaxYear,
  onChangeFilingMode,
  onSelectPreset,
  onResetBlank,
  onExportJson,
  onImportJson,
  onPrint,
  onOpenPrivacyInfo,
}: HeaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportJson(text);
    e.target.value = '';
  };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Brand & Privacy Badge */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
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

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Tax Year Pills */}
            <div
              className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5"
              role="group"
              aria-label="Tax Year"
            >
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

            {/* Filing Mode Toggle */}
            <div
              className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5"
              role="group"
              aria-label="Filing Mode"
            >
              <button
                type="button"
                onClick={() => onChangeFilingMode('individual')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  household.filingMode === 'individual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                Individual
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
                <Users className="h-3.5 w-3.5" />
                Coupled
              </button>
            </div>

            {/* Preset Dropdown */}
            <select
              aria-label="Load Demo Scenario"
              value={selectedPresetId}
              onChange={(e) => {
                if (e.target.value === 'blank') {
                  onResetBlank();
                } else if (e.target.value) {
                  onSelectPreset(e.target.value);
                }
              }}
              className="max-w-[210px] truncate rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="blank">Blank Return</option>
              <option value="custom">Custom Return</option>
              {PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  Demo: {preset.shortLabel}
                </option>
              ))}
            </select>

            {/* Clear / Export / Import / Print */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onResetBlank}
                title="Clear all fields to a blank return"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
              <button
                type="button"
                onClick={onExportJson}
                title="Export JSON Backup"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Import JSON Backup"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Import</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={onPrint}
                title="Print / Save PDF Report"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Print / PDF</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
