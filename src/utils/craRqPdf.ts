import {
  PDFDocument,
  PDFFont,
  PDFPage,
  PDFTextField,
  StandardFonts,
  TextAlignment,
  rgb,
  type RGB,
} from 'pdf-lib';
import type {
  LineItem,
  TaxYear,
  TaxpayerInput,
  TaxpayerReturnResult,
} from '../engine';

const PAGE_W = 612; // US Letter 8.5in * 72
const PAGE_H = 792; // US Letter 11in * 72
const MARGIN_X = 40;
const MARGIN_TOP = 42;
const MARGIN_BOTTOM = 44;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const COLOR_CRA_NAVY = rgb(0.11, 0.17, 0.29);
const COLOR_CRA_RED = rgb(0.75, 0.14, 0.18);
const COLOR_RQ_BLUE = rgb(0.05, 0.31, 0.56);
const COLOR_ON_TEAL = rgb(0.06, 0.37, 0.36);
const COLOR_SLATE_900 = rgb(0.07, 0.1, 0.16);
const COLOR_SLATE_600 = rgb(0.35, 0.4, 0.49);
const COLOR_SLATE_200 = rgb(0.86, 0.89, 0.93);
const COLOR_SLATE_100 = rgb(0.95, 0.96, 0.98);
const COLOR_WHITE = rgb(1, 1, 1);

function sanitizePdfText(text: string): string {
  // Standard Helvetica / WinAnsi encoding safe substitutions
  return text
    .replace(/↔/g, '<->')
    .replace(/→/g, '->')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/’/g, "'")
    .replace(/“|”/g, '"')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/[^\x20-\xFF]/g, ' ');
}

function fmtAmount(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  return safe.toLocaleString('en-CA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

interface FormSection {
  title: string;
  rows: {
    line: string;
    label: string;
    amount: number;
    fieldName: string;
    isBold?: boolean;
    note?: string;
  }[];
}

interface FormSpec {
  agency: string;
  formCode: string;
  title: string;
  subtitle: string;
  accentColor: RGB;
  headerBg: RGB;
  taxYear: TaxYear;
  taxpayer: TaxpayerInput;
  sections: FormSection[];
}

class OfficialFormWriter {
  private doc: PDFDocument;
  private fontRegular: PDFFont;
  private fontBold: PDFFont;
  private page!: PDFPage;
  private y = PAGE_H - MARGIN_TOP;
  private pages: PDFPage[] = [];
  private usedFieldNames = new Set<string>();

  private constructor(doc: PDFDocument, fontRegular: PDFFont, fontBold: PDFFont) {
    this.doc = doc;
    this.fontRegular = fontRegular;
    this.fontBold = fontBold;
  }

  static async create(): Promise<OfficialFormWriter> {
    const doc = await PDFDocument.create();
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    return new OfficialFormWriter(doc, fontRegular, fontBold);
  }

  private uniqueFieldName(base: string): string {
    let candidate = base.replace(/[^A-Za-z0-9_.-]/g, '_');
    let idx = 2;
    while (this.usedFieldNames.has(candidate)) {
      candidate = `${base}_${idx}`;
      idx++;
    }
    this.usedFieldNames.add(candidate);
    return candidate;
  }

  private startNewPage(spec: FormSpec, isFirstOfForm: boolean): void {
    this.page = this.doc.addPage([PAGE_W, PAGE_H]);
    this.pages.push(this.page);
    this.y = PAGE_H - MARGIN_TOP;

    if (isFirstOfForm) {
      this.drawFormHeader(spec);
    } else {
      // Compact continuation header
      this.page.drawRectangle({
        x: MARGIN_X,
        y: this.y - 20,
        width: CONTENT_W,
        height: 20,
        color: spec.headerBg,
      });
      this.page.drawText(
        sanitizePdfText(`${spec.agency} — ${spec.formCode}: ${spec.title} (${spec.taxYear}) — Continued`),
        {
          x: MARGIN_X + 8,
          y: this.y - 14,
          size: 8.5,
          font: this.fontBold,
          color: COLOR_WHITE,
        }
      );
      this.y -= 30;
    }
  }

  private drawFormHeader(spec: FormSpec): void {
    const bannerH = 54;
    this.page.drawRectangle({
      x: MARGIN_X,
      y: this.y - bannerH,
      width: CONTENT_W,
      height: bannerH,
      color: spec.headerBg,
    });
    // Accent bar
    this.page.drawRectangle({
      x: MARGIN_X,
      y: this.y - bannerH,
      width: 5,
      height: bannerH,
      color: spec.accentColor,
    });

    this.page.drawText(sanitizePdfText(spec.agency.toUpperCase()), {
      x: MARGIN_X + 14,
      y: this.y - 16,
      size: 8,
      font: this.fontBold,
      color: rgb(0.82, 0.87, 0.95),
    });

    this.page.drawText(sanitizePdfText(spec.title), {
      x: MARGIN_X + 14,
      y: this.y - 32,
      size: 13.5,
      font: this.fontBold,
      color: COLOR_WHITE,
    });

    this.page.drawText(sanitizePdfText(spec.subtitle), {
      x: MARGIN_X + 14,
      y: this.y - 46,
      size: 8.5,
      font: this.fontRegular,
      color: rgb(0.86, 0.9, 0.96),
    });

    // Right badge: Form Code + Year
    const badgeW = 112;
    const badgeX = MARGIN_X + CONTENT_W - badgeW - 10;
    this.page.drawRectangle({
      x: badgeX,
      y: this.y - 44,
      width: badgeW,
      height: 34,
      color: COLOR_WHITE,
    });
    this.page.drawText(sanitizePdfText(spec.formCode), {
      x: badgeX + 8,
      y: this.y - 24,
      size: 10.5,
      font: this.fontBold,
      color: spec.headerBg,
    });
    this.page.drawText(sanitizePdfText(`Tax Year ${spec.taxYear}`), {
      x: badgeX + 8,
      y: this.y - 38,
      size: 8.5,
      font: this.fontRegular,
      color: COLOR_SLATE_600,
    });

    this.y -= bannerH + 8;

    // Identification bar
    const idH = 32;
    this.page.drawRectangle({
      x: MARGIN_X,
      y: this.y - idH,
      width: CONTENT_W,
      height: idH,
      color: COLOR_SLATE_100,
      borderColor: COLOR_SLATE_200,
      borderWidth: 0.75,
    });

    const birthLabel =
      spec.taxpayer.birthYear >= 1900 ? String(spec.taxpayer.birthYear) : 'Not specified';
    const maritalLabel = spec.taxpayer.maritalStatus.replace('_', '-');

    const drawIdField = (label: string, val: string, x: number) => {
      this.page.drawText(sanitizePdfText(label), {
        x,
        y: this.y - 11,
        size: 7,
        font: this.fontBold,
        color: COLOR_SLATE_600,
      });
      this.page.drawText(sanitizePdfText(val), {
        x,
        y: this.y - 24,
        size: 9,
        font: this.fontBold,
        color: COLOR_SLATE_900,
      });
    };

    drawIdField('TAXPAYER NAME', spec.taxpayer.name || 'Unnamed Taxpayer', MARGIN_X + 10);
    drawIdField(
      'DEC 31 RESIDENCE',
      spec.taxpayer.residenceProvince === 'QC' ? 'Quebec (QC)' : 'Ontario (ON)',
      MARGIN_X + 220
    );
    drawIdField('BIRTH YEAR', birthLabel, MARGIN_X + 345);
    drawIdField('MARITAL STATUS', maritalLabel.toUpperCase(), MARGIN_X + 430);

    this.y -= idH + 10;
  }

  addForm(spec: FormSpec): void {
    this.startNewPage(spec, true);
    const form = this.doc.getForm();

    for (const section of spec.sections) {
      if (section.rows.length === 0) continue;

      const rowHeight = 19;
      const headerH = 19;
      const sectionHeight = headerH + section.rows.length * rowHeight + 10;

      // Never separate a section table across pages if it fits on a single page
      if (this.y - sectionHeight < MARGIN_BOTTOM && sectionHeight < PAGE_H - MARGIN_TOP - MARGIN_BOTTOM - 40) {
        this.startNewPage(spec, false);
      }

      // Section Header
      if (this.y - headerH - rowHeight < MARGIN_BOTTOM) {
        this.startNewPage(spec, false);
      }

      this.page.drawRectangle({
        x: MARGIN_X,
        y: this.y - headerH,
        width: CONTENT_W,
        height: headerH,
        color: COLOR_SLATE_100,
        borderColor: COLOR_SLATE_200,
        borderWidth: 0.75,
      });
      this.page.drawRectangle({
        x: MARGIN_X,
        y: this.y - headerH,
        width: 3,
        height: headerH,
        color: spec.accentColor,
      });
      this.page.drawText(sanitizePdfText(section.title.toUpperCase()), {
        x: MARGIN_X + 9,
        y: this.y - 13,
        size: 8,
        font: this.fontBold,
        color: COLOR_SLATE_900,
      });
      this.page.drawText('LINE', {
        x: MARGIN_X + CONTENT_W - 156,
        y: this.y - 13,
        size: 7.5,
        font: this.fontBold,
        color: COLOR_SLATE_600,
      });
      this.page.drawText('AMOUNT (CAD)', {
        x: MARGIN_X + CONTENT_W - 86,
        y: this.y - 13,
        size: 7.5,
        font: this.fontBold,
        color: COLOR_SLATE_600,
      });

      this.y -= headerH;

      for (const row of section.rows) {
        if (this.y - rowHeight < MARGIN_BOTTOM) {
          this.startNewPage(spec, false);
        }

        const rowTop = this.y;
        const rowBottom = this.y - rowHeight;

        if (row.isBold) {
          this.page.drawRectangle({
            x: MARGIN_X,
            y: rowBottom,
            width: CONTENT_W,
            height: rowHeight,
            color: rgb(0.97, 0.98, 1),
          });
        }

        // Bottom hairline
        this.page.drawLine({
          start: { x: MARGIN_X, y: rowBottom },
          end: { x: MARGIN_X + CONTENT_W, y: rowBottom },
          thickness: row.isBold ? 0.9 : 0.4,
          color: row.isBold ? rgb(0.65, 0.7, 0.78) : COLOR_SLATE_200,
        });

        // Label (truncated cleanly if long)
        const maxLabelChars = 64;
        const rawLabel = sanitizePdfText(row.label);
        const label =
          rawLabel.length > maxLabelChars
            ? `${rawLabel.slice(0, maxLabelChars - 3)}...`
            : rawLabel;

        this.page.drawText(label, {
          x: MARGIN_X + 8,
          y: rowBottom + 6,
          size: row.isBold ? 8.5 : 8,
          font: row.isBold ? this.fontBold : this.fontRegular,
          color: COLOR_SLATE_900,
        });

        // Official Line Number Box
        const lineBoxX = MARGIN_X + CONTENT_W - 160;
        this.page.drawRectangle({
          x: lineBoxX,
          y: rowBottom + 3,
          width: 44,
          height: 13,
          color: row.isBold ? spec.headerBg : COLOR_SLATE_100,
          borderColor: COLOR_SLATE_200,
          borderWidth: 0.5,
        });
        this.page.drawText(sanitizePdfText(row.line), {
          x: lineBoxX + 5,
          y: rowBottom + 6.5,
          size: 7.5,
          font: this.fontBold,
          color: row.isBold ? COLOR_WHITE : COLOR_SLATE_900,
        });

        // Fillable AcroForm Text Field for Amount
        const fieldX = MARGIN_X + CONTENT_W - 108;
        const fieldW = 104;
        const fieldName = this.uniqueFieldName(row.fieldName);
        const textField = form.createTextField(fieldName);
        textField.setText(fmtAmount(row.amount));
        textField.setAlignment(TextAlignment.Right);
        textField.addToPage(this.page, {
          x: fieldX,
          y: rowBottom + 2,
          width: fieldW,
          height: 15,
          borderWidth: 0.5,
          borderColor: COLOR_SLATE_200,
          backgroundColor: row.isBold ? rgb(0.95, 0.97, 1) : COLOR_WHITE,
          textColor: COLOR_SLATE_900,
          font: row.isBold ? this.fontBold : this.fontRegular,
        });

        this.y = rowTop - rowHeight;
      }

      this.y -= 10;
    }
  }

  async finalize(): Promise<Uint8Array> {
    const total = this.pages.length;
    for (let i = 0; i < total; i++) {
      const p = this.pages[i];
      p.drawLine({
        start: { x: MARGIN_X, y: 30 },
        end: { x: MARGIN_X + CONTENT_W, y: 30 },
        thickness: 0.5,
        color: COLOR_SLATE_200,
      });
      p.drawText(
        'CanTax Studio - 100% Local Estimation & Planning Worksheet (Official Line Format, Not NETFILE-Certified)',
        {
          x: MARGIN_X,
          y: 18,
          size: 7,
          font: this.fontRegular,
          color: COLOR_SLATE_600,
        }
      );
      p.drawText(`Page ${i + 1} of ${total}`, {
        x: MARGIN_X + CONTENT_W - 48,
        y: 18,
        size: 7.5,
        font: this.fontBold,
        color: COLOR_SLATE_600,
      });
    }

    const form = this.doc.getForm();
    form.updateFieldAppearances(this.fontRegular);
    return this.doc.save();
  }
}

const SUMMARY_LINES = new Set([
  '15000',
  '23600',
  '26000',
  '35000',
  '42900',
  '42000',
  '42800',
  '43500',
  '48200',
  '48400',
  '48500',
  '199',
  '275',
  '299',
  '399',
  '450',
  '474',
  '479',
  '61500',
  'Surtax',
  'OHP',
]);

function groupLinesToSections(lines: LineItem[], prefix: string): FormSection[] {
  const map = new Map<string, FormSection>();
  for (const item of lines) {
    let sec = map.get(item.section);
    if (!sec) {
      sec = { title: item.section, rows: [] };
      map.set(item.section, sec);
    }
    sec.rows.push({
      line: item.line,
      label: item.label,
      amount: item.amount,
      fieldName: `${prefix}_Line_${item.line}`,
      isBold: SUMMARY_LINES.has(item.line),
      note: item.note,
    });
  }
  return Array.from(map.values());
}

function buildCraT1Spec(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): FormSpec {
  const isQC = taxpayer.residenceProvince === 'QC';
  return {
    agency: 'Canada Revenue Agency (CRA)',
    formCode: isQC ? '5005-R (T1 QC)' : '5006-R (T1 ON)',
    title: 'T1 Income Tax and Benefit Return',
    subtitle: isQC
      ? 'Federal T1 General for Quebec Residents (includes 16.5% Quebec Abatement & Line 43800)'
      : 'Federal T1 General for Ontario Residents (harmonized with Form ON428 Line 42800)',
    accentColor: COLOR_CRA_RED,
    headerBg: COLOR_CRA_NAVY,
    taxYear,
    taxpayer,
    sections: groupLinesToSections(result.federal.lines, 'T1'),
  };
}

function buildOntarioON428Spec(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): FormSpec {
  return {
    agency: 'Canada Revenue Agency · Province of Ontario',
    formCode: 'ON428 (5006-C)',
    title: 'Ontario Tax (Form ON428)',
    subtitle: 'Ontario Brackets, Non-Refundable Credits, 2-Tier Surtax, Reduction & OHP',
    accentColor: COLOR_ON_TEAL,
    headerBg: COLOR_CRA_NAVY,
    taxYear,
    taxpayer,
    sections: result.ontario ? groupLinesToSections(result.ontario.lines, 'ON428') : [],
  };
}

function buildQuebecTP1Spec(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): FormSpec {
  return {
    agency: 'Revenu Québec',
    formCode: 'TP-1.D-V',
    title: 'Income Tax Return (Revenu Québec TP-1)',
    subtitle: 'Quebec Income, Worker Deduction, Schedule B, Schedule A, Schedule R & Line 454 Transfer',
    accentColor: rgb(0.18, 0.56, 0.85),
    headerBg: COLOR_RQ_BLUE,
    taxYear,
    taxpayer,
    sections: result.quebec ? groupLinesToSections(result.quebec.lines, 'TP1') : [],
  };
}

function buildCrossProvinceSpec(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): FormSpec {
  const cp = result.crossProvince;
  const sections: FormSection[] = [
    {
      title: 'CRA Form RC381 — Inter-Provincial CPP & QPP Reconciliation',
      rows: [
        { line: 'Earn', label: 'Total CPP/QPP pensionable earnings (all T4/RL-1 slips)', amount: cp.totalPensionableEarnings, fieldName: 'RC381_PensionableEarnings' },
        { line: 'CPP1', label: 'CPP Tier 1 contributions paid (Box 16)', amount: cp.cpp1Paid, fieldName: 'RC381_CPP1Paid' },
        { line: 'CPP2', label: 'CPP2 contributions paid (Box 16A)', amount: cp.cpp2Paid, fieldName: 'RC381_CPP2Paid' },
        { line: 'QPP1', label: 'QPP Tier 1 contributions paid (Box 17 / RL-1 Box B.A)', amount: cp.qpp1Paid, fieldName: 'RC381_QPP1Paid' },
        { line: 'QPP2', label: 'QPP2 contributions paid (Box 17A / RL-1 Box B.B)', amount: cp.qpp2Paid, fieldName: 'RC381_QPP2Paid' },
        { line: '30800', label: 'Allowable base CPP/QPP credit (CRA Line 30800)', amount: cp.allowableTier1Base, fieldName: 'RC381_Line_30800', isBold: true },
        { line: '22215', label: 'Enhanced CPP/QPP deduction (CRA Line 22215 / TP-1 Line 248)', amount: cp.totalEnhancedDeduction, fieldName: 'RC381_Line_22215', isBold: true },
        { line: '44800', label: 'CPP/QPP overpayment refund (CRA Line 44800)', amount: cp.cppQppOverpayment, fieldName: 'RC381_Line_44800', isBold: true },
      ],
    },
    {
      title: 'EI Overpayment & Revenu Québec Schedule R (QPIP)',
      rows: [
        { line: 'EIPd', label: 'Total EI premiums paid (Box 18 / RL-1 Box C)', amount: cp.totalEiPaid, fieldName: 'EI_TotalPaid' },
        { line: 'EIReq', label: `Required EI premiums (${taxpayer.residenceProvince} resident rate)`, amount: cp.requiredEi, fieldName: 'EI_Required' },
        { line: '45000', label: 'EI overpayment refund (CRA Line 45000)', amount: cp.eiOverpayment, fieldName: 'EI_Line_45000', isBold: true },
        { line: 'QPIPPd', label: 'QPIP premiums paid on slips (Box 55 / RL-1 Box H)', amount: cp.qpipPaidOnSlips, fieldName: 'SchR_QpipPaid' },
        { line: '439', label: 'Schedule R QPIP premium payable (TP-1 Line 439)', amount: cp.scheduleRQpipPayable, fieldName: 'SchR_Line_439', isBold: true },
        { line: '31205', label: 'Allowable QPIP non-refundable credit (CRA Line 31205)', amount: cp.allowableQpipCredit, fieldName: 'SchR_Line_31205', isBold: true },
      ],
    },
    {
      title: 'Inter-Provincial Tax Withholdings, Line 43800 <-> TP-1 Line 454 & RL-1 Boxes E / J',
      rows: [
        { line: 'Box22', label: 'Federal Box 22 income tax deducted (all slips)', amount: cp.federalBox22TaxWithheld, fieldName: 'CP_Box22Total' },
        { line: 'OutQC', label: 'Out-of-province Box 22 tax withheld (45% cap base)', amount: cp.outOfProvinceTaxWithheld, fieldName: 'CP_OutOfProvinceBox22' },
        { line: 'BoxE', label: 'RL-1 Box E Quebec income tax deducted', amount: cp.rl1BoxEQuebecTaxWithheld, fieldName: 'CP_RL1BoxE' },
        { line: 'BoxJ', label: 'RL-1 Box J private health benefit (TP-1 Line 101 only)', amount: cp.rl1BoxJPrivateHealthBenefit, fieldName: 'CP_RL1BoxJ' },
        { line: '43700', label: 'CRA Line 43700 total income tax deducted', amount: cp.craLine43700TaxDeducted, fieldName: 'CP_Line_43700', isBold: true },
        { line: '43800', label: 'Tax transfer CRA Line 43800 <-> Revenu Québec TP-1 Line 454', amount: cp.actualLine43800Transfer, fieldName: 'CP_Line_43800', isBold: true },
      ],
    },
  ];

  return {
    agency: 'CRA Form RC381 & Revenu Québec Schedule R',
    formCode: 'RC381 / Sch. R',
    title: 'ON <-> QC Cross-Province Reconciliation Schedules',
    subtitle: `Scenario: ${cp.scenario} · Agencies: ${cp.agenciesToFile.join(' + ')}`,
    accentColor: rgb(0.85, 0.47, 0.02),
    headerBg: COLOR_CRA_NAVY,
    taxYear,
    taxpayer,
    sections,
  };
}

export async function generateCraT1Pdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): Promise<Uint8Array> {
  const writer = await OfficialFormWriter.create();
  writer.addForm(buildCraT1Spec(taxYear, taxpayer, result));
  return writer.finalize();
}

export async function generateOntarioON428Pdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): Promise<Uint8Array> {
  const writer = await OfficialFormWriter.create();
  writer.addForm(buildOntarioON428Spec(taxYear, taxpayer, result));
  return writer.finalize();
}

export async function generateQuebecTP1Pdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): Promise<Uint8Array> {
  const writer = await OfficialFormWriter.create();
  writer.addForm(buildQuebecTP1Spec(taxYear, taxpayer, result));
  return writer.finalize();
}

export async function generateCrossProvinceSchedulesPdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): Promise<Uint8Array> {
  const writer = await OfficialFormWriter.create();
  writer.addForm(buildCrossProvinceSpec(taxYear, taxpayer, result));
  return writer.finalize();
}

export async function generateCompleteFilingPackagePdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): Promise<Uint8Array> {
  const writer = await OfficialFormWriter.create();
  writer.addForm(buildCraT1Spec(taxYear, taxpayer, result));

  if (result.ontario) {
    writer.addForm(buildOntarioON428Spec(taxYear, taxpayer, result));
  }
  if (result.quebec) {
    writer.addForm(buildQuebecTP1Spec(taxYear, taxpayer, result));
  }
  if (
    result.crossProvince.hasOutOfProvinceEmployment ||
    result.crossProvince.cppQppOverpayment > 0 ||
    result.crossProvince.eiOverpayment > 0 ||
    result.crossProvince.scheduleRQpipPayable > 0
  ) {
    writer.addForm(buildCrossProvinceSpec(taxYear, taxpayer, result));
  }

  return writer.finalize();
}

export interface OfficialTemplateFillResult {
  pdfBytes: Uint8Array;
  detectedAgency: 'CRA' | 'Revenu Québec' | 'Mixed';
  totalFields: number;
  matchedFields: { fieldName: string; line: string; value: string }[];
}

/**
 * Auto-fill an official blank CRA (5006-R, 5005-R, ON428, RC381) or Revenu Québec (TP-1.D-V)
 * fillable AcroForm PDF by matching standard CRA 5-digit and Revenu Québec 3-digit line numbers.
 */
export async function fillOfficialGovernmentPdfTemplate(
  templateBytes: Uint8Array | ArrayBuffer,
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): Promise<OfficialTemplateFillResult> {
  const pdfDoc = await PDFDocument.load(templateBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const fields = form.getFields();

  // Build line-code -> formatted value lookup maps
  const craMap = new Map<string, string>();
  for (const item of result.federal.lines) {
    if (/^\d{5}$/.test(item.line)) {
      craMap.set(item.line, fmtAmount(item.amount));
    }
  }
  if (result.ontario) {
    for (const item of result.ontario.lines) {
      if (/^\d{5}$/.test(item.line)) {
        craMap.set(item.line, fmtAmount(item.amount));
      }
    }
  }

  const rqMap = new Map<string, string>();
  if (result.quebec) {
    for (const item of result.quebec.lines) {
      if (/^\d{3}$/.test(item.line)) {
        rqMap.set(item.line, fmtAmount(item.amount));
      }
    }
  }

  // Detect whether template is CRA or Revenu Québec based on field names
  let craHints = 0;
  let rqHints = 0;
  for (const f of fields) {
    const n = f.getName();
    if (/\b(?:10100|15000|23600|26000|30000|42000|43500|48400|58040|61500)\b/.test(n) || /T1|ON428|RC381/i.test(n)) {
      craHints++;
    }
    if (/(?:TP1|Ligne|L)(?:[_\s-]?)(?:101|199|275|299|350|401|450|454|474|479)\b/i.test(n)) {
      rqHints++;
    }
  }

  const detectedAgency: 'CRA' | 'Revenu Québec' | 'Mixed' =
    craHints > 0 && rqHints === 0
      ? 'CRA'
      : rqHints > 0 && craHints === 0
        ? 'Revenu Québec'
        : taxpayer.residenceProvince === 'QC' && rqHints >= craHints
          ? 'Revenu Québec'
          : 'CRA';

  const matchedFields: { fieldName: string; line: string; value: string }[] = [];

  for (const field of fields) {
    if (!(field instanceof PDFTextField)) continue;
    const name = field.getName();

    // Check taxpayer identification fields
    if (/^(?:taxpayer[_ ]?)?(?:full[_ ]?)?name$/i.test(name) && taxpayer.name) {
      field.setText(taxpayer.name);
      matchedFields.push({ fieldName: name, line: 'ID', value: taxpayer.name });
      continue;
    }
    if (/tax[_ ]?year/i.test(name)) {
      field.setText(String(taxYear));
      matchedFields.push({ fieldName: name, line: 'Year', value: String(taxYear) });
      continue;
    }

    // 1. Try 5-digit CRA / ON428 line codes
    const m5 = name.match(/(?:^|[^0-9])(\d{5})(?:$|[^0-9])/);
    if (m5 && craMap.has(m5[1])) {
      const val = craMap.get(m5[1])!;
      field.setText(val);
      matchedFields.push({ fieldName: name, line: m5[1], value: val });
      continue;
    }

    // 2. Try 3-digit Revenu Québec TP-1 line codes (only when RQ template or TP1-prefixed)
    if (detectedAgency !== 'CRA' || /tp1|rq|ligne|schr/i.test(name)) {
      const m3 = name.match(/(?:line|ligne|tp1|schr|l)[_\s.-]*(\d{3})(?:$|[^0-9])/i) ??
        name.match(/^(\d{3})$/);
      if (m3 && rqMap.has(m3[1])) {
        const val = rqMap.get(m3[1])!;
        field.setText(val);
        matchedFields.push({ fieldName: name, line: m3[1], value: val });
      }
    }
  }

  try {
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    form.updateFieldAppearances(helvetica);
  } catch {
    // Some encrypted/XFA-hybrid government PDFs don't allow font re-appearance
  }

  const pdfBytes = await pdfDoc.save();
  return {
    pdfBytes,
    detectedAgency,
    totalFields: fields.length,
    matchedFields,
  };
}

export function downloadPdfBytes(bytes: Uint8Array, fileName: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
