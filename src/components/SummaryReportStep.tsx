import { useMemo, useState } from 'react';
import { Download, Printer, Search } from 'lucide-react';
import type { HouseholdInput, HouseholdReturnResult, LineItem } from '../engine';
import { formatCurrency } from '../utils/format';

interface SummaryReportStepProps {
  household: HouseholdInput;
  result: HouseholdReturnResult;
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
  onExportJson,
  onPrint,
}: SummaryReportStepProps) {
  const [activePerson, setActivePerson] = useState<'primary' | 'spouse'>('primary');
  const [search, setSearch] = useState('');
  const [hideZeros, setHideZeros] = useState(true);
  const [formFilter, setFormFilter] = useState<'all' | 'federal' | 'provincial'>('all');

  const who: 'primary' | 'spouse' =
    household.filingMode === 'coupled' ? activePerson : 'primary';
  const tpInput = who === 'primary' ? household.primary : household.spouse;
  const tpRes = who === 'primary' ? result.primary : result.spouse!;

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
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF
          </button>
        </div>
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
