import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  ShieldCheck,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import type { HouseholdInput, ParsedDocumentResult } from '../engine';
import { parseDroppedFile } from '../utils/documentReader';

interface DocumentDropzoneProps {
  household: HouseholdInput;
  recentResults: ParsedDocumentResult[];
  onChangeRecentResults: (docs: ParsedDocumentResult[]) => void;
  onApplyDocuments: (docs: ParsedDocumentResult[], target: 'primary' | 'spouse') => void;
  canUndo: boolean;
  onUndo: () => void;
}

export function DocumentDropzone({
  household,
  recentResults,
  onChangeRecentResults,
  onApplyDocuments,
  canUndo,
  onUndo,
}: DocumentDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [target, setTarget] = useState<'primary' | 'spouse'>('primary');
  const [autoApply, setAutoApply] = useState(true);
  const [pendingApply, setPendingApply] = useState<ParsedDocumentResult[]>([]);

  const effectiveTarget: 'primary' | 'spouse' =
    household.filingMode === 'coupled' ? target : 'primary';

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsParsing(true);
    try {
      const parsedAll: ParsedDocumentResult[] = [];
      for (const file of files) {
        const docs = await parseDroppedFile(file);
        parsedAll.push(...docs);
      }

      onChangeRecentResults([...recentResults, ...parsedAll]);
      const validDocs = parsedAll.filter((d) => d.docType !== 'UNKNOWN');

      if (autoApply && validDocs.length > 0) {
        onApplyDocuments(validDocs, effectiveTarget);
        setPendingApply([]);
      } else {
        setPendingApply(validDocs);
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      void handleFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="no-print mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Drag &amp; Drop Tax Documents to Autofill
          </h2>
          <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 sm:inline-flex">
            <ShieldCheck className="h-3 w-3" />
            Parsed 100% in-browser
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {household.filingMode === 'coupled' && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setTarget('primary')}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  effectiveTarget === 'primary'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {household.primary.name || 'Primary'}
              </button>
              <button
                type="button"
                onClick={() => setTarget('spouse')}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  effectiveTarget === 'spouse'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {household.spouse.name || 'Spouse'}
              </button>
            </div>
          )}

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600">
            <input
              type="checkbox"
              checked={autoApply}
              onChange={(e) => setAutoApply(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Auto-apply
          </label>

          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Undo2 className="h-3 w-3" /> Undo Autofill
            </button>
          )}
        </div>
      </div>

      {/* Drop Area */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 text-center transition ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/70'
            : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30'
        }`}
      >
        {isParsing ? (
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            Extracting slip boxes locally in your browser...
          </div>
        ) : (
          <>
            <FileUp className="h-5 w-5 text-indigo-600" />
            <p className="mt-1 text-xs font-semibold text-slate-800">
              Drop all your tax documents once here — autofills across every tab automatically
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Supports T4, Relevé 1 (RL-1), T4A, T5, T3, T5008 (PDF/CSV), RRSP, FHSA, T2202, NOA
              &amp; Donation receipts (EN/FR)
            </p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.csv,.txt,.json,application/pdf,text/csv,application/json"
          onChange={(e) => {
            if (e.target.files?.length) void handleFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      </div>

      {/* Extracted Results Summary */}
      {recentResults.length > 0 && (
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Imported Document Results ({recentResults.length})
            </span>
            <div className="flex items-center gap-2">
              {pendingApply.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyDocuments(pendingApply, effectiveTarget);
                    setPendingApply([]);
                  }}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                >
                  Apply {pendingApply.length} Document{pendingApply.length > 1 ? 's' : ''} to Studio
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onChangeRecentResults([]);
                  setPendingApply([]);
                }}
                aria-label="Dismiss import results"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {recentResults.map((doc) => {
              const ok = doc.docType !== 'UNKNOWN';
              return (
                <div
                  key={doc.id}
                  className={`rounded-xl border p-3 text-xs ${
                    ok
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-amber-200 bg-amber-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      {ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                      )}
                      <span>{doc.label}</span>
                    </div>
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {ok
                        ? pendingApply.some((p) => p.id === doc.id)
                          ? 'Ready to Apply'
                          : 'Autofilled'
                        : 'Needs Manual Entry'}
                    </span>
                  </div>

                  {doc.extractedFields.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {doc.extractedFields.map((f, idx) => (
                        <span
                          key={idx}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 tabular-nums"
                        >
                          <span className="text-slate-500">{f.label}:</span>{' '}
                          <strong>{f.value}</strong>
                        </span>
                      ))}
                    </div>
                  )}

                  {doc.warnings.map((w, idx) => (
                    <p key={idx} className="mt-1.5 text-[11px] text-amber-800">
                      {w}
                    </p>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
