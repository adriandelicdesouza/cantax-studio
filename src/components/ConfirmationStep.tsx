import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileDown,
  FileUp,
  Loader2,
  Lock,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import type { HouseholdInput, HouseholdReturnResult } from '../engine';
import {
  buildFilingAudit,
  downloadPdfBytes,
  fillOfficialGovernmentPdfTemplate,
  generateCompleteFilingPackagePdf,
  generateCraT1Pdf,
  generateCrossProvinceSchedulesPdf,
  generateOntarioON428Pdf,
  generateQuebecTP1Pdf,
  type OfficialTemplateFillResult,
} from '../utils/craRqPdf';
import { formatCurrency } from '../utils/format';

interface ConfirmationStepProps {
  household: HouseholdInput;
  result: HouseholdReturnResult;
  isExportUnlocked: boolean;
  onRequestUnlock: () => void;
  onLockExports: () => void;
  onJumpToProfile: () => void;
  onJumpToSlips: () => void;
}

export function ConfirmationStep({
  household,
  result,
  isExportUnlocked,
  onRequestUnlock,
  onLockExports,
  onJumpToProfile,
  onJumpToSlips,
}: ConfirmationStepProps) {
  const [activePerson, setActivePerson] = useState<'primary' | 'spouse'>('primary');
  const [confirmIdentity, setConfirmIdentity] = useState(false);
  const [confirmNumbers, setConfirmNumbers] = useState(false);
  const [confirmDisclaimer, setConfirmDisclaimer] = useState(false);
  const [pdfBusy, setPdfBusy] = useState<string | null>(null);
  const [templateStatus, setTemplateStatus] = useState<{
    tone: 'ok' | 'warn';
    message: string;
  } | null>(null);
  const [templateDragging, setTemplateDragging] = useState(false);
  const templateInputRef = useRef<HTMLInputElement>(null);

  const who: 'primary' | 'spouse' =
    household.filingMode === 'coupled' ? activePerson : 'primary';
  const tpInput = who === 'primary' ? household.primary : household.spouse;
  const tpRes = who === 'primary' ? result.primary : result.spouse!;
  const otherSpouse = who === 'primary' ? household.spouse : household.primary;

  const audit = buildFilingAudit(result.taxYear, tpInput, tpRes);
  const missingCount = audit.identityItems.filter((i) => i.status === 'missing').length;
  const allConfirmed = confirmIdentity && confirmNumbers && confirmDisclaimer;

  const safeName =
    (tpInput.name || (who === 'primary' ? 'primary' : 'spouse'))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'taxpayer';

  const spouseMeta =
    household.filingMode === 'coupled'
      ? {
          name: otherSpouse.name,
          firstName: otherSpouse.firstName,
          middleName: otherSpouse.middleName,
          lastName: otherSpouse.lastName,
          sin: otherSpouse.sin,
          netIncome:
            who === 'primary'
              ? (result.spouse?.netIncome ?? 0)
              : result.primary.netIncome,
        }
      : null;

  const handleGeneratePdf = async (kind: 'package' | 't1' | 'on428' | 'tp1' | 'cross') => {
    if (!isExportUnlocked) {
      onRequestUnlock();
      return;
    }
    setPdfBusy(kind);
    try {
      if (kind === 'package') {
        const bytes = await generateCompleteFilingPackagePdf(result.taxYear, tpInput, tpRes, {
          spouse: spouseMeta,
        });
        downloadPdfBytes(bytes, `cantax-${result.taxYear}-${safeName}-official-cra-rq-package.pdf`);
      } else if (kind === 't1') {
        const formCode = tpRes.residenceProvince === 'QC' ? '5005-R' : '5006-R';
        const bytes = await generateCraT1Pdf(result.taxYear, tpInput, tpRes, {
          spouse: spouseMeta,
        });
        downloadPdfBytes(bytes, `CRA-T1-${formCode}-${result.taxYear}-${safeName}.pdf`);
      } else if (kind === 'on428') {
        const bytes = await generateOntarioON428Pdf(result.taxYear, tpInput, tpRes);
        downloadPdfBytes(bytes, `CRA-ON428-5006-C-${result.taxYear}-${safeName}.pdf`);
      } else if (kind === 'tp1') {
        const bytes = await generateQuebecTP1Pdf(result.taxYear, tpInput, tpRes);
        downloadPdfBytes(bytes, `RevenuQuebec-TP1-${result.taxYear}-${safeName}.pdf`);
      } else if (kind === 'cross') {
        const bytes = await generateCrossProvinceSchedulesPdf(result.taxYear, tpInput, tpRes);
        downloadPdfBytes(bytes, `CRA-RC381-ScheduleR-${result.taxYear}-${safeName}.pdf`);
      }
    } finally {
      setPdfBusy(null);
    }
  };

  const handleOfficialTemplateFile = async (file: File) => {
    setPdfBusy('template');
    setTemplateStatus(null);
    try {
      const buf = await file.arrayBuffer();
      const fillResult: OfficialTemplateFillResult = await fillOfficialGovernmentPdfTemplate(
        buf,
        result.taxYear,
        tpInput,
        tpRes
      );
      downloadPdfBytes(fillResult.pdfBytes, `filled-${file.name}`);
      setTemplateStatus({
        tone: fillResult.matchedFields.length > 0 ? 'ok' : 'warn',
        message:
          fillResult.matchedFields.length > 0
            ? `Filled ${fillResult.matchedFields.length} of ${fillResult.totalFields} AcroForm fields (${fillResult.detectedAgency}) and downloaded filled-${file.name}.`
            : `Downloaded copy of ${file.name}, but found 0 standard AcroForm line fields (${fillResult.totalFields} total). Use the official CRA/RQ package exports below instead.`,
      });
    } catch {
      setTemplateStatus({
        tone: 'warn',
        message: 'Could not read that PDF as an AcroForm template. Use the built-in CRA/RQ PDF generators below.',
      });
    } finally {
      setPdfBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Final Review, Confirmation &amp; Official PDF Export
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Verify every CRA T1 Page 1 field, mailing address, and calculated return total before
            generating your official PDF packages.
          </p>
        </div>

        {household.filingMode === 'coupled' && (
          <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActivePerson('primary')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                who === 'primary' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              {household.primary.name || 'Primary'}
            </button>
            <button
              type="button"
              onClick={() => setActivePerson('spouse')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                who === 'spouse' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              {household.spouse.name || 'Spouse'}
            </button>
          </div>
        )}
      </div>

      {/* 1. T1 Page 1 Personal & Address Field Audit */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              CRA T1 &amp; Revenu Québec Identification Field Check ({audit.filledIdentityCount}/
              {audit.totalIdentityCount} populated)
            </h3>
          </div>
          <button
            type="button"
            onClick={onJumpToProfile}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Edit3 className="h-3.5 w-3.5" /> Edit in Profile
          </button>
        </div>

        {missingCount > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>{missingCount} recommended identification field(s)</strong> (such as address,
              city, postal code, or birth date) are currently blank. You can still export now, or
              click <strong>Edit in Profile</strong> to fill them into CRA T1 Page 1 automatically.
            </span>
          </div>
        )}

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {audit.identityItems.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold text-slate-800">{item.label}</div>
                <div className="text-[10px] text-slate-500">{item.targetBox}</div>
                <div className="mt-0.5 truncate font-medium text-slate-900">
                  {item.value || <span className="italic text-slate-400">Blank</span>}
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  item.status === 'filled'
                    ? 'bg-emerald-100 text-emerald-800'
                    : item.status === 'missing'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-200 text-slate-600'
                }`}
              >
                {item.status === 'filled'
                  ? 'Filled'
                  : item.status === 'missing'
                    ? 'Blank'
                    : 'Optional'}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Return & Forms Coverage Audit */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900">
            Forms &amp; Calculated Totals Audit ({result.taxYear})
          </h3>
          <button
            type="button"
            onClick={onJumpToSlips}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Edit3 className="h-3.5 w-3.5" /> Review Slips
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3.5 text-xs">
            <div className="font-bold text-slate-900">{audit.craFormLabel}</div>
            <p className="mt-0.5 text-slate-600">
              {audit.craLinesPopulated} active CRA line boxes + Page 1 ID &amp; intermediate totals
              mapped directly onto the official 8-page CRA PDF.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3.5 text-xs">
            <div className="font-bold text-slate-900">{audit.provincialFormLabel}</div>
            <p className="mt-0.5 text-slate-600">
              {audit.provincialLinesPopulated} active provincial tax lines ready.
              {tpRes.quebec &&
                ' Note: Revenu Québec gates automated PDF downloads behind Cloudflare, so our official-line TP-1.D-V fillable PDF is generated locally (or drop your own TP-1 PDF below).'}
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Total Income</div>
            <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
              {formatCurrency(tpRes.totalIncome)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Taxable Income</div>
            <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
              {formatCurrency(tpRes.taxableIncome)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-500">Total Tax Payable</div>
            <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
              {formatCurrency(tpRes.totalTaxPayable)}
            </div>
          </div>
          <div
            className={`rounded-xl p-3 ${
              tpRes.combinedRefundOrOwing >= 0 ? 'bg-emerald-50' : 'bg-rose-50'
            }`}
          >
            <div className="text-[11px] text-slate-600">
              {tpRes.combinedRefundOrOwing >= 0 ? 'Estimated Refund' : 'Estimated Owing'}
            </div>
            <div
              className={`mt-0.5 text-sm font-bold tabular-nums ${
                tpRes.combinedRefundOrOwing >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {formatCurrency(Math.abs(tpRes.combinedRefundOrOwing))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Mandatory Confirmation Step */}
      <section className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Confirmation Before Exporting Official PDFs
            </h3>
          </div>
          {!allConfirmed && (
            <button
              type="button"
              onClick={() => {
                setConfirmIdentity(true);
                setConfirmNumbers(true);
                setConfirmDisclaimer(true);
              }}
              className="text-xs font-semibold text-indigo-700 underline hover:text-indigo-900"
            >
              Check all
            </button>
          )}
        </div>

        <div className="mt-3 space-y-2.5 text-xs text-slate-800">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
            <input
              type="checkbox"
              checked={confirmIdentity}
              onChange={(e) => setConfirmIdentity(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>
              I have checked my name, date of birth, mailing address, postal code, and December 31
              province of residence above.
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
            <input
              type="checkbox"
              checked={confirmNumbers}
              onChange={(e) => setConfirmNumbers(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>
              I have reviewed all imported/entered slips (T4, RL-1, T4A, T5, T3, T5008),
              deductions, credits, and cross-province transfers.
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
            <input
              type="checkbox"
              checked={confirmDisclaimer}
              onChange={(e) => setConfirmDisclaimer(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <span>
              I understand CanTax Studio runs 100% locally as an estimation &amp; planning tool and
              is not CRA NETFILE or Revenu Québec NetFile certified filing software.
            </span>
          </label>
        </div>

        {/* Export Actions (unlocked when confirmed) */}
        <div className="mt-4 border-t border-indigo-200/70 pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-white/80 px-3.5 py-2.5">
            {isExportUnlocked ? (
              <>
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                  <Unlock className="h-4 w-4 text-emerald-600" />
                  Official PDF Exports Unlocked (V2 Prototype)
                </div>
                <button
                  type="button"
                  onClick={onLockExports}
                  className="text-[11px] font-semibold text-slate-500 underline hover:text-slate-800"
                >
                  Re-lock Paywall
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-950">
                  <Lock className="h-4 w-4 text-indigo-600" />
                  Official PDF Export · <span className="font-bold">$4.99 CAD</span> per return
                </div>
                <button
                  type="button"
                  onClick={onRequestUnlock}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-indigo-700"
                >
                  Unlock Exports — $4.99
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={(isExportUnlocked && !allConfirmed) || pdfBusy !== null}
              onClick={() => void handleGeneratePdf('package')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {pdfBusy === 'package' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              Download Complete CRA &amp; RQ Package PDF
            </button>

            <button
              type="button"
              disabled={(isExportUnlocked && !allConfirmed) || pdfBusy !== null}
              onClick={() => void handleGeneratePdf('t1')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <FileDown className="h-3.5 w-3.5 text-indigo-600" />
              CRA T1 ({tpRes.residenceProvince === 'QC' ? '5005-R' : '5006-R'})
            </button>

            {tpRes.ontario && (
              <button
                type="button"
                disabled={(isExportUnlocked && !allConfirmed) || pdfBusy !== null}
                onClick={() => void handleGeneratePdf('on428')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <FileDown className="h-3.5 w-3.5 text-teal-600" />
                Ontario ON428 (5006-C)
              </button>
            )}

            {tpRes.quebec && (
              <button
                type="button"
                disabled={(isExportUnlocked && !allConfirmed) || pdfBusy !== null}
                onClick={() => void handleGeneratePdf('tp1')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <FileDown className="h-3.5 w-3.5 text-sky-700" />
                Revenu Québec TP-1.D-V
              </button>
            )}

            <button
              type="button"
              disabled={(isExportUnlocked && !allConfirmed) || pdfBusy !== null}
              onClick={() => void handleGeneratePdf('cross')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <FileDown className="h-3.5 w-3.5 text-amber-600" />
              CRA RC381 &amp; Schedule R
            </button>
          </div>

          {!allConfirmed && (
            <p className="mt-2 text-[11px] font-medium text-indigo-800">
              Complete the 3 confirmation checkboxes above to unlock official PDF exports.
            </p>
          )}

          {/* Optional blank government PDF template auto-filler (especially for Revenu Québec TP-1 from revenuquebec.ca) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setTemplateDragging(true);
            }}
            onDragLeave={() => setTemplateDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setTemplateDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file && allConfirmed) void handleOfficialTemplateFile(file);
            }}
            onClick={() => {
              if (allConfirmed) templateInputRef.current?.click();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && allConfirmed) {
                e.preventDefault();
                templateInputRef.current?.click();
              }
            }}
            className={`mt-3 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed px-3.5 py-2.5 text-xs transition ${
              !allConfirmed
                ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                : templateDragging
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-400'
            }`}
          >
            <FileUp className="h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              <strong>Have an official Revenu Québec TP-1 or CRA fillable PDF?</strong> Drop it here
              after confirming to inject your calculated values directly into its form fields.
            </span>
            <input
              ref={templateInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleOfficialTemplateFile(file);
                e.target.value = '';
              }}
              className="hidden"
            />
          </div>

          {templateStatus && (
            <div
              className={`mt-2.5 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                templateStatus.tone === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{templateStatus.message}</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
