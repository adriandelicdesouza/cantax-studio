import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileDown,
  FileUp,
  Loader2,
  Lock,
  Printer,
  Search,
  Unlock,
} from 'lucide-react';
import type { HouseholdInput, HouseholdReturnResult, LineItem } from '../engine';
import {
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

interface SummaryReportStepProps {
  household: HouseholdInput;
  result: HouseholdReturnResult;
  isExportUnlocked: boolean;
  onRequestUnlock: () => void;
  onLockExports: () => void;
  onExportJson: () => void;
  onPrint: () => void;
}

function LineTableCard({
  title,
  subtitle,
  lines,
  query,
  hideZeros,
}: {
  title: string;
  subtitle: string;
  lines: LineItem[];
  query: string;
  hideZeros: boolean;
}) {
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lines.filter((item) => {
      if (hideZeros && item.amount === 0) return false;
      if (!q) return true;
      return (
        item.line.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        (item.note?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [lines, query, hideZeros]);

  const sections = useMemo(() => {
    const map = new Map<string, LineItem[]>();
    for (const item of filtered) {
      const existing = map.get(item.section) ?? [];
      existing.push(item);
      map.set(item.section, existing);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="print-clean-card print-form-card rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="print-card-header border-b border-slate-100 pb-3">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>

      {sections.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">
          No matching lines found for the current filter.
        </p>
      ) : (
        <div className="mt-4 space-y-5 print:mt-3 print:space-y-3">
          {sections.map(([sectionName, items]) => {
            const sectionFinalLine = items[items.length - 1];
            return (
              <div key={sectionName} className="print-table-group">
                <div className="print-section-heading flex items-center justify-between rounded-t-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
                  <span>{sectionName}</span>
                  <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                    Key line ({sectionFinalLine.line}): {formatCurrency(sectionFinalLine.amount)}
                  </span>
                </div>
                <div className="overflow-x-auto print:overflow-visible">
                  <table className="print-data-table w-full text-left text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item, idx) => {
                        const isSummaryLine =
                          item.line === '15000' ||
                          item.line === '23600' ||
                          item.line === '26000' ||
                          item.line === '35000' ||
                          item.line === '42000' ||
                          item.line === '42800' ||
                          item.line === '43500' ||
                          item.line === '48200' ||
                          item.line === '48400' ||
                          item.line === '48500' ||
                          item.line === '199' ||
                          item.line === '275' ||
                          item.line === '299' ||
                          item.line === '450' ||
                          item.line === '474' ||
                          item.line === '479';
                        return (
                          <tr
                            key={`${item.line}-${idx}`}
                            className={isSummaryLine ? 'bg-slate-50/80 font-semibold' : ''}
                          >
                            <td className="w-20 py-2 pr-2 font-mono text-[11px] text-slate-500 print:py-1">
                              {item.line}
                            </td>
                            <td className="py-2 pr-3 text-slate-800 print:py-1">
                              <div>{item.label}</div>
                              {item.note && (
                                <div className="text-[10px] font-normal text-amber-700">
                                  {item.note}
                                </div>
                              )}
                            </td>
                            <td className="w-32 py-2 text-right font-medium text-slate-900 tabular-nums print:py-1">
                              {formatCurrency(item.amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SummaryReportStep({
  household,
  result,
  isExportUnlocked,
  onRequestUnlock,
  onLockExports,
  onExportJson,
  onPrint,
}: SummaryReportStepProps) {
  const [activePerson, setActivePerson] = useState<'primary' | 'spouse'>('primary');
  const [search, setSearch] = useState('');
  const [hideZeros, setHideZeros] = useState(true);
  const [formFilter, setFormFilter] = useState<'all' | 'federal' | 'provincial'>('all');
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
  const safeName = (tpInput.name || (who === 'primary' ? 'primary' : 'spouse'))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'taxpayer';

  const otherSpouse = who === 'primary' ? household.spouse : household.primary;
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

  const handleGeneratePdf = async (
    kind: 'package' | 't1' | 'on428' | 'tp1' | 'cross'
  ) => {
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
      if (fillResult.matchedFields.length > 0) {
        setTemplateStatus({
          tone: 'ok',
          message: `Filled ${fillResult.matchedFields.length} of ${fillResult.totalFields} AcroForm fields (${fillResult.detectedAgency} template) and downloaded filled-${file.name}.`,
        });
      } else {
        setTemplateStatus({
          tone: 'warn',
          message: `Downloaded copy of ${file.name}, but found 0 standard CRA/RQ line-number AcroForm fields (${fillResult.totalFields} total fields). Some government PDFs use XFA instead of AcroForm — use the instant fillable CRA/RQ PDFs above instead.`,
        });
      }
    } catch {
      setTemplateStatus({
        tone: 'warn',
        message: 'Could not read that PDF as a fillable AcroForm template. Use the built-in CRA/RQ PDF generators above.',
      });
    } finally {
      setPdfBusy(null);
    }
  };

  return (
    <table className="print-frame-table w-full">
      <thead className="print-frame-spacer hidden">
        <tr>
          <td>
            <div className="h-[0.45in]" />
          </td>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="print-frame-cell p-0">
            <div className="space-y-5">
              {/* Print-only Header */}
              <div className="print-only print-card-header hidden border-b border-slate-300 pb-3">
                <h1 className="text-lg font-bold">
                  CanTax Studio — {result.taxYear} Personal Income Tax Filing Summary
                </h1>
                <p className="text-xs text-slate-600">
                  Taxpayer: {tpInput.name || (who === 'primary' ? 'Primary' : 'Spouse')} · Dec 31
                  Residence: {tpRes.residenceProvince} · Filing Agencies:{' '}
                  {tpRes.crossProvince.agenciesToFile.join(' & ')}
                </p>
              </div>

      {/* Screen Header & Action Controls */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Line-by-Line Filing Summary</h2>
          <p className="mt-1 text-sm text-slate-600">
            Complete line-by-line worksheet for {result.taxYear} ready for review, JSON backup, or
            clean PDF printing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> JSON Backup
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isExportUnlocked) {
                onRequestUnlock();
                return;
              }
              onPrint();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Official CRA & Revenu Québec Fillable PDF Export Panel */}
      <div className="no-print rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-white/80 px-3.5 py-2">
          {isExportUnlocked ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                Official PDF Exports Unlocked (V2 Prototype)
              </span>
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
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
                <Lock className="h-3.5 w-3.5 text-indigo-600" />
                Official PDF Export · <strong>$4.99 CAD</strong> per return
              </span>
              <button
                type="button"
                onClick={onRequestUnlock}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700"
              >
                Unlock — $4.99
              </button>
            </>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Export Directly into Official CRA &amp; Revenu Québec PDF Packages
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Populates the official <strong>canada.ca</strong> CRA PDFs (
              {tpRes.residenceProvince === 'QC' ? '5005-R' : '5006-R + ON428 5006-C'} &amp; RC381
              {result.taxYear === 2026 ? ', using latest 2025 CRA form' : `, ${result.taxYear} package`}
              ){tpRes.quebec ? ' + Revenu Québec TP-1.D-V & Schedule R' : ''} locally for{' '}
              <strong>{tpInput.name || (who === 'primary' ? 'Primary' : 'Spouse')}</strong>.
            </p>
          </div>

          <button
            type="button"
            disabled={pdfBusy !== null}
            onClick={() => void handleGeneratePdf('package')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
          >
            {pdfBusy === 'package' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            Download Complete Filing Package PDF
          </button>
        </div>

        {/* Individual Form Download Buttons */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pdfBusy !== null}
            onClick={() => void handleGeneratePdf('t1')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            {pdfBusy === 't1' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5 text-indigo-600" />
            )}
            CRA T1 General ({tpRes.residenceProvince === 'QC' ? '5005-R' : '5006-R'})
          </button>

          {tpRes.ontario && (
            <button
              type="button"
              disabled={pdfBusy !== null}
              onClick={() => void handleGeneratePdf('on428')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              {pdfBusy === 'on428' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5 text-teal-600" />
              )}
              Ontario ON428 (5006-C)
            </button>
          )}

          {tpRes.quebec && (
            <button
              type="button"
              disabled={pdfBusy !== null}
              onClick={() => void handleGeneratePdf('tp1')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              {pdfBusy === 'tp1' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5 text-sky-700" />
              )}
              Revenu Québec TP-1.D-V
            </button>
          )}

          <button
            type="button"
            disabled={pdfBusy !== null}
            onClick={() => void handleGeneratePdf('cross')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            {pdfBusy === 'cross' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5 text-amber-600" />
            )}
            CRA RC381 &amp; RQ Schedule R
          </button>
        </div>

        {/* Optional: Drop Blank Official CRA / Revenu Québec Fillable PDF Template */}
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
            if (file) void handleOfficialTemplateFile(file);
          }}
          onClick={() => templateInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              templateInputRef.current?.click();
            }
          }}
          className={`mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-3.5 py-2.5 text-xs transition ${
            templateDragging
              ? 'border-indigo-500 bg-indigo-50'
              : 'border-slate-300 bg-white/80 hover:border-indigo-400'
          }`}
        >
          <div className="flex items-center gap-2 text-slate-700">
            {pdfBusy === 'template' ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-600" />
            ) : (
              <FileUp className="h-4 w-4 shrink-0 text-indigo-600" />
            )}
            <span>
              <strong>Fill Your Own Official CRA/RQ PDF:</strong> Drop a blank fillable PDF from{' '}
              <span className="font-mono text-[11px]">canada.ca</span> or{' '}
              <span className="font-mono text-[11px]">revenuquebec.ca</span> to inject your
              calculated line values into its AcroForm fields.
            </span>
          </div>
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

      {/* Filter Bar */}
      <div className="no-print flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        {household.filingMode === 'coupled' && (
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setActivePerson('primary')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                who === 'primary' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              {household.primary.name || 'Primary'}
            </button>
            <button
              type="button"
              onClick={() => setActivePerson('spouse')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                who === 'spouse' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              {household.spouse.name || 'Spouse'}
            </button>
          </div>
        )}

        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search line number or label (e.g. 43800, OHP, QPIP)..."
            className="w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-8 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
          {(['all', 'federal', 'provincial'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFormFilter(tab)}
              className={`rounded-md px-2.5 py-1 font-medium capitalize ${
                formFilter === tab ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {tab === 'provincial'
                ? tpRes.residenceProvince === 'QC'
                  ? 'QC TP-1'
                  : 'ON428'
                : tab}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={hideZeros}
            onChange={(e) => setHideZeros(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600"
          />
          Hide $0 lines
        </label>
      </div>

      {/* Line-by-Line Finalized Values (blurred behind $4.99 paywall banner until unlocked) */}
      <div className="relative">
        {!isExportUnlocked && (
          <div className="no-print sticky top-24 z-10 mx-auto mb-[-180px] flex max-w-md flex-col items-center rounded-2xl border border-indigo-200 bg-white/95 p-6 text-center shadow-xl backdrop-blur-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-base font-bold text-slate-900">
              Unlock Finalized Line-by-Line Values
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Unlock every official CRA T1, ON428, and Revenu Québec TP-1 line value plus fillable
              PDF exports for <strong className="text-slate-900">$4.99 CAD</strong>.
            </p>
            <button
              type="button"
              onClick={onRequestUnlock}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Lock className="h-3.5 w-3.5" />
              Unlock Full Return — $4.99
            </button>
          </div>
        )}

        <div
          className={`space-y-6 transition ${
            !isExportUnlocked ? 'pointer-events-none select-none opacity-65 blur-md' : ''
          }`}
          aria-hidden={!isExportUnlocked}
        >
          {/* CRA T1 General */}
          {(formFilter === 'all' || formFilter === 'federal') && (
            <LineTableCard
              title={`Federal CRA T1 General (${result.taxYear})`}
              subtitle={`${tpInput.name || 'Taxpayer'} · Net Balance: ${
                tpRes.federal.netBalance >= 0
                  ? `Refund ${formatCurrency(tpRes.federal.refundLine48400)}`
                  : `Owing ${formatCurrency(tpRes.federal.balanceOwingLine48500)}`
              }`}
              lines={tpRes.federal.lines}
              query={search}
              hideZeros={hideZeros}
            />
          )}

          {/* Ontario ON428 */}
          {(formFilter === 'all' || formFilter === 'provincial') && tpRes.ontario && (
            <LineTableCard
              title={`Ontario Form ON428 (${result.taxYear})`}
              subtitle={`Total Ontario Tax carried to CRA Line 42800: ${formatCurrency(tpRes.ontario.totalOntarioTax)}`}
              lines={tpRes.ontario.lines}
              query={search}
              hideZeros={hideZeros}
            />
          )}

          {/* Revenu Québec TP-1 */}
          {(formFilter === 'all' || formFilter === 'provincial') && tpRes.quebec && (
            <LineTableCard
              title={`Revenu Québec TP-1 (${result.taxYear})`}
              subtitle={`Net Balance: ${
                tpRes.quebec.netBalance >= 0
                  ? `Refund ${formatCurrency(tpRes.quebec.refundLine474)}`
                  : `Owing ${formatCurrency(tpRes.quebec.balanceOwingLine479)}`
              }`}
              lines={tpRes.quebec.lines}
              query={search}
              hideZeros={hideZeros}
            />
          )}
        </div>
      </div>

      {/* Explicit Print Disclaimer */}
      <div className="print-table-group rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] leading-relaxed text-slate-600">
        <strong>Disclaimer:</strong> CanTax Studio is a 100% client-side tax estimation and
        planning tool and is <strong>not</strong> CRA NETFILE or Revenu Québec NetFile certified
        tax filing software. Verify all official line entries against your CRA / Revenu Québec
        slips and certified filing software before submitting.
      </div>
            </div>
          </td>
        </tr>
      </tbody>
      <tfoot className="print-frame-spacer hidden">
        <tr>
          <td>
            <div className="h-[0.45in]" />
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
