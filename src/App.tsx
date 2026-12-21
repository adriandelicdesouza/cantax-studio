import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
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
  getTaxpayerNameParts,
  type HouseholdInput,
  type OptimizationSettings,
  type ParsedDocumentResult,
  type TaxYear,
  type TaxpayerInput,
} from './engine';
import { ConfirmationStep } from './components/ConfirmationStep';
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
  | 'summary'
  | 'confirm';

const BASE_STEPS: { id: StepId; title: string; shortLabel: string; icon: typeof UserCheck }[] = [
  { id: 'welcome', title: 'Start', shortLabel: 'Start', icon: Home },
  { id: 'profile', title: 'Profile', shortLabel: 'Profile', icon: UserCheck },
  { id: 'slips', title: 'Slips', shortLabel: 'Slips', icon: FileSpreadsheet },
  { id: 'deductions', title: 'Deductions', shortLabel: 'Deductions', icon: PiggyBank },
  { id: 'cross-province', title: 'ON ↔ QC', shortLabel: 'ON ↔ QC', icon: ArrowLeftRight },
  { id: 'optimizer', title: 'Optimizer', shortLabel: 'Optimizer', icon: Sparkles },
  { id: 'summary', title: 'Summary', shortLabel: 'Summary', icon: FileText },
  { id: 'confirm', title: 'Confirm', shortLabel: 'Confirm', icon: ClipboardCheck },
];

const CROSS_PROVINCE_SCENARIOS = new Set([
  'QC_RESIDENT_ON_WORK',
  'ON_RESIDENT_QC_WORK',
  'MIXED_PROVINCE_WORK',
]);

function hasFullName(tp: TaxpayerInput): boolean {
  const parts = getTaxpayerNameParts(tp);
  const first = (tp.firstName ?? parts.first).trim();
  const last = (tp.lastName ?? parts.last).trim();
  return first.length > 0 && last.length > 0;
}

function isTaxpayerProfileComplete(tp: TaxpayerInput): boolean {
  if (!hasFullName(tp)) return false;
  if (typeof tp.canadianCitizen !== 'boolean') return false;
  if (tp.canadianCitizen && typeof tp.electionsCanadaConsent !== 'boolean') return false;
  if (typeof tp.maritalStatusChanged !== 'boolean') return false;
  if (tp.maritalStatusChanged && !tp.maritalStatusChangeDate?.trim()) return false;
  if (typeof tp.residencyStatusChanged !== 'boolean') return false;
  if (tp.residencyStatusChanged && !tp.residencyChangeDate?.trim()) return false;
  if (typeof tp.foreignPropertyOver100k !== 'boolean') return false;
  if (typeof tp.soldPrincipalResidence !== 'boolean') return false;
  if (typeof tp.deceasedTaxpayer !== 'boolean') return false;
  if (tp.deceasedTaxpayer && !tp.deceasedDate?.trim()) return false;
  if (typeof tp.craOnlineMail !== 'boolean') return false;
  return true;
}

const DEFAULT_DEMO_T1_ANSWERS: Partial<TaxpayerInput> = {
  canadianCitizen: true,
  electionsCanadaConsent: true,
  maritalStatusChanged: false,
  residencyStatusChanged: false,
  foreignPropertyOver100k: false,
  soldPrincipalResidence: false,
  deceasedTaxpayer: false,
  craOnlineMail: true,
};

export default function App() {
  const [household, setHousehold] = useState<HouseholdInput>(() => loadHouseholdState());
  const [previousHousehold, setPreviousHousehold] = useState<HouseholdInput | null>(null);
  const [recentImportResults, setRecentImportResults] = useState<ParsedDocumentResult[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('blank');
  const [activeStep, setActiveStep] = useState<StepId>('welcome');
  const [maxReachedStepIdx, setMaxReachedStepIdx] = useState<number>(0);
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
    loaded.primary = { ...DEFAULT_DEMO_T1_ANSWERS, ...loaded.primary };
    loaded.spouse = { ...DEFAULT_DEMO_T1_ANSWERS, ...loaded.spouse };
    setHousehold(loaded);
    setSelectedPresetId(presetId);
    setMaxReachedStepIdx(BASE_STEPS.length - 1);
    setToast({ tone: 'info', message: `Loaded demo scenario (${loaded.taxYear}).` });
  };

  const handleResetBlank = () => {
    setPreviousHousehold(household);
    setHousehold(createBlankHousehold());
    setRecentImportResults([]);
    setSelectedPresetId('blank');
    setMaxReachedStepIdx(1);
    setActiveStep('profile');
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
    setMaxReachedStepIdx(0);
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
    setMaxReachedStepIdx(BASE_STEPS.length - 1);
    setToast({ tone: 'info', message: 'Imported JSON tax return successfully.' });
  };

  const handlePrint = () => {
    setActiveStep('summary');
    window.setTimeout(() => window.print(), 100);
  };

  const isCrossProvinceRelevant =
    CROSS_PROVINCE_SCENARIOS.has(result.primary.crossProvince.scenario) ||
    (household.filingMode === 'coupled' &&
      result.spouse !== null &&
      CROSS_PROVINCE_SCENARIOS.has(result.spouse.crossProvince.scenario));

  const visibleSteps = useMemo(() => {
    const filtered = BASE_STEPS.filter(
      (s) => s.id !== 'cross-province' || isCrossProvinceRelevant
    );
    return filtered.map((s, idx) => ({
      ...s,
      label: idx === 0 ? s.title : `${idx}. ${s.title}`,
    }));
  }, [isCrossProvinceRelevant]);

  const isProfileValid =
    isTaxpayerProfileComplete(household.primary) &&
    (household.filingMode !== 'coupled' || isTaxpayerProfileComplete(household.spouse));

  useEffect(() => {
    if (activeStep === 'cross-province' && !isCrossProvinceRelevant) {
      setActiveStep('deductions');
    }
  }, [activeStep, isCrossProvinceRelevant]);

  const currentStepIdx = Math.max(
    0,
    visibleSteps.findIndex((s) => s.id === activeStep)
  );
  const isWelcome = activeStep === 'welcome';

  const handleNextStep = () => {
    if (activeStep === 'profile' && !isProfileValid) {
      setToast({
        tone: 'error',
        message:
          household.filingMode === 'coupled'
            ? 'Please enter First & Last Name and answer all T1 questionnaire items for both taxpayers.'
            : 'Please enter your First & Last Name and answer all T1 questionnaire items before continuing.',
      });
      return;
    }
    const nextIdx = currentStepIdx + 1;
    if (nextIdx >= visibleSteps.length) return;
    setActiveStep(visibleSteps[nextIdx].id);
    setMaxReachedStepIdx((prev) => Math.max(prev, nextIdx));
  };

  return (
    <div className="print-layout-block flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {!isWelcome && (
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
      )}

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

      {/* Guided Step Flow Navigation (hidden on Welcome start page) */}
      {!isWelcome && (
        <nav
          aria-label="Tax Interview Steps"
          className="no-print relative border-b border-slate-200 bg-white"
        >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <ol className="flex flex-wrap items-center justify-between gap-y-1.5 py-2.5 sm:flex-nowrap">
            {visibleSteps.map((step, idx) => {
              const Icon = step.icon;
              const isActive = activeStep === step.id;
              const isCompleted = idx < currentStepIdx;
              const isLast = idx === visibleSteps.length - 1;
              const isLocked = idx > maxReachedStepIdx || (idx > 1 && !isProfileValid);
              return (
                <li key={step.id} className="flex min-w-0 flex-1 items-center">
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      if (!isLocked) setActiveStep(step.id);
                    }}
                    title={
                      isLocked
                        ? 'Complete the current step first to unlock'
                        : undefined
                    }
                    aria-current={isActive ? 'step' : undefined}
                    className={`group relative flex w-full min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-600/20'
                        : isLocked
                          ? 'cursor-not-allowed text-slate-400 opacity-50'
                          : isCompleted
                            ? 'bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/80'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : isCompleted
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      ) : (
                        <Icon className="h-3 w-3" />
                      )}
                    </span>
                    <span className="truncate sm:hidden">{step.shortLabel}</span>
                    <span className="hidden truncate sm:inline">{step.label}</span>
                    {isActive && (
                      <span className="pointer-events-none absolute -bottom-2.5 left-1/2 hidden h-0.5 w-10 -translate-x-1/2 rounded-full bg-indigo-600 sm:block" />
                    )}
                  </button>

                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={`mx-0.5 hidden shrink-0 items-center sm:flex ${
                        isCompleted ? 'text-emerald-500' : isActive ? 'text-indigo-400' : 'text-slate-300'
                      }`}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Continuous flow progress track */}
        <div className="h-0.5 w-full bg-slate-100">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 via-indigo-500 to-indigo-600 transition-all duration-300"
            style={{ width: `${((currentStepIdx + 1) / visibleSteps.length) * 100}%` }}
          />
        </div>
      </nav>
      )}

      {/* Main Content (+ Sticky Refund Sidebar outside Welcome page) */}
      <main
        className={`print-layout-block print-page-shell mx-auto w-full flex-1 px-4 sm:px-6 ${
          isWelcome ? 'max-w-3xl py-8 sm:py-12' : 'max-w-7xl py-6'
        }`}
      >
        {isWelcome ? (
          <WelcomeStep
            household={household}
            recentResults={recentImportResults}
            onChangeRecentResults={setRecentImportResults}
            onApplyDocuments={handleApplyDocuments}
            canUndo={previousHousehold !== null}
            onUndo={handleUndoAutofill}
            onChangeTaxYear={handleChangeTaxYear}
            onChangeFilingMode={handleChangeFilingMode}
            onStartManual={() => {
              setActiveStep('profile');
              setMaxReachedStepIdx((prev) => Math.max(prev, 1));
            }}
            onContinueToReview={() => {
              setActiveStep('profile');
              setMaxReachedStepIdx((prev) => Math.max(prev, 1));
            }}
            onOpenPrivacyInfo={() => setLegalModalTab('how-it-works')}
          />
        ) : (
        <div className="print-layout-block grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="print-layout-block min-w-0 lg:col-span-8">
            {activeStep !== 'summary' &&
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
              <ProfileStep
                household={household}
                onUpdateTaxpayer={handleUpdateTaxpayer}
                onSwitchToCoupled={() => handleChangeFilingMode('coupled')}
              />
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
            {activeStep === 'confirm' && (
              <ConfirmationStep
                household={household}
                result={result}
                onJumpToProfile={() => setActiveStep('profile')}
                onJumpToSlips={() => setActiveStep('slips')}
              />
            )}

            {/* Step Footer Controls */}
            <div className="no-print mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
              <button
                type="button"
                disabled={currentStepIdx <= 0}
                onClick={() => setActiveStep(visibleSteps[currentStepIdx - 1].id)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous Step
              </button>
              <button
                type="button"
                disabled={
                  currentStepIdx >= visibleSteps.length - 1 ||
                  (activeStep === 'profile' && !isProfileValid)
                }
                onClick={handleNextStep}
                title={
                  activeStep === 'profile' && !isProfileValid
                    ? 'Complete your name and all T1 questionnaire items to continue'
                    : undefined
                }
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                Next Step <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <RefundSidebar
              household={household}
              result={result}
              isCrossProvinceRelevant={isCrossProvinceRelevant}
              canJumpToCrossProvince={
                isCrossProvinceRelevant &&
                isProfileValid &&
                visibleSteps.findIndex((s) => s.id === 'cross-province') <= maxReachedStepIdx
              }
              onJumpToCrossProvince={() => {
                const cpIdx = visibleSteps.findIndex((s) => s.id === 'cross-province');
                if (isCrossProvinceRelevant && isProfileValid && cpIdx >= 0 && cpIdx <= maxReachedStepIdx) {
                  setActiveStep('cross-province');
                }
              }}
            />
          </div>
        </div>
        )}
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
