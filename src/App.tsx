import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Home,
  PiggyBank,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  applyParsedDocumentsToHousehold,
  calculateHouseholdReturn,
  createBlankHousehold,
  getPresetById,
  type HouseholdInput,
  type OptimizationSettings,
  type ParsedDocumentResult,
  type TaxYear,
  type TaxpayerInput,
} from './engine';
import { CrossProvinceStep } from './components/CrossProvinceStep';
import { DeductionsCreditsStep } from './components/DeductionsCreditsStep';
import { Header } from './components/Header';
import { LegalPrivacyModal, type LegalModalTab } from './components/LegalPrivacyModal';
import { OptimizerStep } from './components/OptimizerStep';
import { ProfileStep } from './components/ProfileStep';
import { RefundSidebar } from './components/RefundSidebar';
import { SlipsStep } from './components/SlipsStep';
import { SummaryReportStep } from './components/SummaryReportStep';
import { WelcomeStep } from './components/WelcomeStep';
import {
  STORAGE_KEY,
  exportHouseholdJson,
  loadHouseholdState,
  parseImportedHouseholdJson,
  saveHouseholdState,
} from './utils/storage';

type StepId =
  | 'welcome'
  | 'profile'
  | 'slips'
  | 'deductions'
  | 'cross-province'
  | 'optimizer'
  | 'summary';

const STEPS: { id: StepId; label: string; shortLabel: string; icon: typeof UserCheck }[] = [
  { id: 'welcome', label: 'Start', shortLabel: 'Start', icon: Home },
  { id: 'profile', label: '1. Profile', shortLabel: 'Profile', icon: UserCheck },
  { id: 'slips', label: '2. Slips', shortLabel: 'Slips', icon: FileSpreadsheet },
  { id: 'deductions', label: '3. Deductions', shortLabel: 'Deductions', icon: PiggyBank },
  { id: 'cross-province', label: '4. ON ↔ QC', shortLabel: 'ON ↔ QC', icon: ArrowLeftRight },
  { id: 'optimizer', label: '5. Optimizer', shortLabel: 'Optimizer', icon: Sparkles },
  { id: 'summary', label: '6. Summary', shortLabel: 'Summary', icon: FileText },
];

export default function App() {
  const [household, setHousehold] = useState<HouseholdInput>(() => loadHouseholdState());
  const [previousHousehold, setPreviousHousehold] = useState<HouseholdInput | null>(null);
  const [recentImportResults, setRecentImportResults] = useState<ParsedDocumentResult[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('blank');
  const [activeStep, setActiveStep] = useState<StepId>('welcome');
  const [legalModalTab, setLegalModalTab] = useState<LegalModalTab | null>(null);
  const [toast, setToast] = useState<{ tone: 'info' | 'error'; message: string } | null>(null);

  useEffect(() => {
    saveHouseholdState(household);
  }, [household]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const result = useMemo(() => calculateHouseholdReturn(household), [household]);

  const handleUpdateTaxpayer = (who: 'primary' | 'spouse', patch: Partial<TaxpayerInput>) => {
    setSelectedPresetId('custom');
    setHousehold((prev) => ({
      ...prev,
      [who]: { ...prev[who], ...patch },
    }));
  };

  const handleChangeTaxYear = (taxYear: TaxYear) => {
    setHousehold((prev) => ({ ...prev, taxYear }));
  };

  const handleChangeFilingMode = (filingMode: 'individual' | 'coupled') => {
    setHousehold((prev) => ({ ...prev, filingMode }));
  };

  const handleSelectPreset = (presetId: string) => {
    if (presetId === 'custom' || presetId === 'blank') return;
    const loaded = getPresetById(presetId);
    setHousehold(loaded);
    setSelectedPresetId(presetId);
    setToast({ tone: 'info', message: `Loaded demo scenario (${loaded.taxYear}).` });
  };

  const handleResetBlank = () => {
    setPreviousHousehold(household);
    setHousehold(createBlankHousehold());
    setRecentImportResults([]);
    setSelectedPresetId('blank');
    setToast({ tone: 'info', message: 'Reset to a blank return.' });
  };

  const handleEraseLocalData = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem('cantax_studio_v1');
    } catch {
      // Ignore storage errors
    }
    setPreviousHousehold(null);
    setRecentImportResults([]);
    setHousehold(createBlankHousehold());
    setSelectedPresetId('blank');
    setActiveStep('welcome');
    setToast({
      tone: 'info',
      message: 'Erased all CanTax Studio data saved in this browser.',
    });
  };

  const handleApplyDocuments = (
    docs: ParsedDocumentResult[],
    target: 'primary' | 'spouse'
  ) => {
    setPreviousHousehold(household);
    setHousehold((prev) =>
      applyParsedDocumentsToHousehold(prev, docs, target, { updateTaxYear: true })
    );
    setSelectedPresetId('custom');
    setToast({
      tone: 'info',
      message: `Autofilled ${docs.length} document${docs.length > 1 ? 's' : ''} into CanTax Studio.`,
    });
  };

  const handleUndoAutofill = () => {
    if (!previousHousehold) return;
    setHousehold(previousHousehold);
    setPreviousHousehold(null);
    setToast({ tone: 'info', message: 'Reverted last autofill.' });
  };

  const handleApplyOptimization = (opt: OptimizationSettings) => {
    setHousehold((prev) => ({ ...prev, optimization: opt }));
    setToast({ tone: 'info', message: 'Applied optimal spousal tax strategy.' });
  };

  const handleImportJson = (raw: string) => {
    const parsed = parseImportedHouseholdJson(raw);
    if (!parsed.ok) {
      setToast({ tone: 'error', message: parsed.error });
      return;
    }
    setHousehold(parsed.data);
    setSelectedPresetId('custom');
    setToast({ tone: 'info', message: 'Imported JSON tax return successfully.' });
  };

  const handlePrint = () => {
    setActiveStep('summary');
    window.setTimeout(() => window.print(), 100);
  };

  const currentStepIdx = STEPS.findIndex((s) => s.id === activeStep);

  return (
    <div className="print-layout-block flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        household={household}
        selectedPresetId={selectedPresetId}
        onChangeTaxYear={handleChangeTaxYear}
        onChangeFilingMode={handleChangeFilingMode}
        onSelectPreset={handleSelectPreset}
        onResetBlank={handleResetBlank}
        onExportJson={() => exportHouseholdJson(household)}
        onImportJson={handleImportJson}
        onPrint={handlePrint}
        onOpenPrivacyInfo={() => setLegalModalTab('how-it-works')}
      />

      {toast && (
        <div className="no-print mx-auto mt-3 w-full max-w-7xl px-4 sm:px-6">
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
              toast.tone === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-indigo-200 bg-indigo-50 text-indigo-800'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      {/* Guided Step Navigation */}
      <nav
        aria-label="Tax Interview Steps"
        className="no-print border-b border-slate-200 bg-white"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid grid-cols-4 gap-1 py-2 sm:grid-cols-7">
            {STEPS.map((step) => {
              const Icon = step.icon;
              const isActive = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate sm:hidden">{step.shortLabel}</span>
                  <span className="hidden truncate sm:inline">{step.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content + Sticky Refund Sidebar */}
      <main className="print-layout-block print-page-shell mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <div className="print-layout-block grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="print-layout-block min-w-0 lg:col-span-8">
            {activeStep === 'welcome' && (
              <WelcomeStep
                household={household}
                recentResults={recentImportResults}
                onChangeRecentResults={setRecentImportResults}
                onApplyDocuments={handleApplyDocuments}
                canUndo={previousHousehold !== null}
                onUndo={handleUndoAutofill}
                onStartManual={() => setActiveStep('profile')}
                onContinueToReview={() => setActiveStep('profile')}
                onOpenPrivacyInfo={() => setLegalModalTab('how-it-works')}
              />
            )}
            {activeStep !== 'welcome' &&
              activeStep !== 'summary' &&
              recentImportResults.some((d) => d.docType !== 'UNKNOWN') && (
                <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2 text-xs text-emerald-900">
                  <span>
                    Autofilled from {recentImportResults.filter((d) => d.docType !== 'UNKNOWN').length}{' '}
                    imported document(s) — verify or override any field below, then continue.
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveStep('welcome')}
                    className="font-semibold text-emerald-800 underline hover:text-emerald-950"
                  >
                    Add more docs
                  </button>
                </div>
              )}
            {activeStep === 'profile' && (
              <ProfileStep household={household} onUpdateTaxpayer={handleUpdateTaxpayer} />
            )}
            {activeStep === 'slips' && (
              <SlipsStep household={household} onUpdateTaxpayer={handleUpdateTaxpayer} />
            )}
            {activeStep === 'deductions' && (
              <DeductionsCreditsStep
                household={household}
                onUpdateTaxpayer={handleUpdateTaxpayer}
              />
            )}
            {activeStep === 'cross-province' && (
              <CrossProvinceStep
                household={household}
                result={result}
                onUpdateTaxpayer={handleUpdateTaxpayer}
              />
            )}
            {activeStep === 'optimizer' && (
              <OptimizerStep
                household={household}
                onUpdateTaxpayer={handleUpdateTaxpayer}
                onApplyOptimization={handleApplyOptimization}
              />
            )}
            {activeStep === 'summary' && (
              <SummaryReportStep
                household={household}
                result={result}
                onExportJson={() => exportHouseholdJson(household)}
                onPrint={handlePrint}
              />
            )}

            {/* Step Footer Controls */}
            <div className="no-print mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
              <button
                type="button"
                disabled={currentStepIdx <= 0}
                onClick={() => setActiveStep(STEPS[currentStepIdx - 1].id)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous Step
              </button>
              <button
                type="button"
                disabled={currentStepIdx >= STEPS.length - 1}
                onClick={() => setActiveStep(STEPS[currentStepIdx + 1].id)}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next Step <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <RefundSidebar
              household={household}
              result={result}
              onJumpToCrossProvince={() => setActiveStep('cross-province')}
            />
          </div>
        </div>
      </main>

      {/* Persistent Disclaimer & Legal Footer */}
      <footer className="no-print border-t border-slate-200 bg-white py-4">
        <div className="mx-auto max-w-7xl space-y-2 px-4 text-center text-xs text-slate-500 sm:px-6">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-semibold text-slate-700">
            <button
              type="button"
              onClick={() => setLegalModalTab('how-it-works')}
              className="hover:text-indigo-700 hover:underline"
            >
              How Privacy Works
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setLegalModalTab('privacy')}
              className="hover:text-indigo-700 hover:underline"
            >
              Privacy Policy
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setLegalModalTab('terms')}
              className="hover:text-indigo-700 hover:underline"
            >
              Terms of Service
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setLegalModalTab('legal')}
              className="hover:text-indigo-700 hover:underline"
            >
              Legal &amp; Tax Disclaimer
            </button>
          </div>
          <p>
            <strong>CanTax Studio</strong> runs 100% locally in your browser with zero backend,
            zero telemetry, and zero uploads. This tool is for Canadian personal income tax
            estimation and planning (ON &amp; QC, 2023–2026) and is <strong>not</strong> CRA
            NETFILE or Revenu Québec NetFile certified filing software.
          </p>
        </div>
      </footer>

      <LegalPrivacyModal
        openTab={legalModalTab}
        onSelectTab={setLegalModalTab}
        onClose={() => setLegalModalTab(null)}
        onEraseLocalData={handleEraseLocalData}
      />
    </div>
  );
}
