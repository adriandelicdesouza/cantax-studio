import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  parseCsvTaxDocument,
  parseTaxDocumentText,
  type ParsedDocumentResult,
} from '../engine/slipParser';
import { parseImportedHouseholdJson } from './storage';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

async function extractPdfTextAndFields(buffer: ArrayBuffer): Promise<{
  text: string;
  formFields: Record<string, string>;
}> {
  const formFields: Record<string, string> = {};

  // 1. Extract AcroForm fields if present via pdf-lib
  try {
    const pdfDoc = await PDFDocument.load(buffer.slice(0), { ignoreEncryption: true });
    const form = pdfDoc.getForm();
    for (const field of form.getFields()) {
      const name = field.getName();
      try {
        // Text fields
        const maybeText = field as unknown as { getText?: () => string | undefined };
        if (typeof maybeText.getText === 'function') {
          const val = maybeText.getText();
          if (val && val.trim()) formFields[name] = val.trim();
        }
      } catch {
        // Ignore non-text or malformed fields
      }
    }
  } catch {
    // Ignore AcroForm errors; text extraction still proceeds
  }

  // 2. Extract positioned text page-by-page using pdfjs-dist (100% local worker)
  let fullText = '';
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer.slice(0)),
      useSystemFonts: true,
    });
    const doc = await loadingTask.promise;
    const pages: string[] = [];

    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();

      // Group items into visual rows by Y coordinate (within 3.5pt tolerance), then sort left-to-right
      const rows: { y: number; items: { x: number; str: string }[] }[] = [];
      for (const item of content.items) {
        if (!('str' in item) || typeof item.str !== 'string' || !item.str.trim()) continue;
        const x = item.transform[4] ?? 0;
        const y = item.transform[5] ?? 0;
        let row = rows.find((r) => Math.abs(r.y - y) <= 3.5);
        if (!row) {
          row = { y, items: [] };
          rows.push(row);
        }
        row.items.push({ x, str: item.str });
      }

      rows.sort((a, b) => b.y - a.y);
      const pageLines = rows.map((row) =>
        row.items
          .sort((a, b) => a.x - b.x)
          .map((i) => i.str)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim()
      );
      pages.push(pageLines.join('\n'));
    }

    fullText = pages.join('\n\n--- PAGE BREAK ---\n\n');
  } catch {
    // If pdfjs fails, AcroForm fields may still allow parsing
  }

  // Also append key-value pairs from AcroForm fields as searchable text
  if (Object.keys(formFields).length > 0) {
    const fieldSummary = Object.entries(formFields)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    fullText = fullText ? `${fullText}\n\n${fieldSummary}` : fieldSummary;
  }

  return { text: fullText, formFields };
}

export async function parseDroppedFile(file: File): Promise<ParsedDocumentResult[]> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.json')) {
    const raw = await file.text();
    const parsed = parseImportedHouseholdJson(raw);
    if (parsed.ok) {
      return [
        {
          id: `doc-json-${Date.now()}`,
          fileName: file.name,
          docType: 'JSON_BACKUP',
          label: `CanTax Studio Backup (${parsed.data.taxYear} · ${parsed.data.primary.residenceProvince})`,
          confidence: 'high',
          detectedTaxYear: parsed.data.taxYear,
          importedHousehold: parsed.data,
          warnings: ['Applying a JSON backup replaces your current studio data.'],
          extractedFields: [
            { label: 'Tax Year', value: String(parsed.data.taxYear) },
            { label: 'Mode', value: parsed.data.filingMode },
            { label: 'Primary', value: parsed.data.primary.name || 'Unnamed' },
          ],
        },
      ];
    }
    return [
      {
        id: `doc-json-err-${Date.now()}`,
        fileName: file.name,
        docType: 'UNKNOWN',
        label: `${file.name} — Invalid JSON`,
        confidence: 'low',
        warnings: [parsed.error],
        extractedFields: [],
      },
    ];
  }

  if (lower.endsWith('.csv')) {
    const csvText = await file.text();
    return parseCsvTaxDocument(file.name, csvText);
  }

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    const { text, formFields } = await extractPdfTextAndFields(buffer);
    return parseTaxDocumentText(file.name, text, formFields);
  }

  if (lower.endsWith('.txt') || file.type.startsWith('text/')) {
    const text = await file.text();
    return parseTaxDocumentText(file.name, text);
  }

  return [
    {
      id: `doc-unsupported-${Date.now()}`,
      fileName: file.name,
      docType: 'UNKNOWN',
      label: `${file.name} — Unsupported File Type`,
      confidence: 'low',
      warnings: [
        'Supported formats: PDF tax slips (T4, RL-1, T4A, T5, T3, T5008, RRSP, FHSA, T2202, NOA, Donation receipts), CSV brokerage exports, TXT slips, and CanTax JSON backups.',
      ],
      extractedFields: [],
    },
  ];
}
