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
import {
  getTaxpayerNameParts,
  type LineItem,
  type TaxYear,
  type TaxpayerInput,
  type TaxpayerReturnResult,
} from '../engine';
import craFormCoordsRaw from './craFormCoords.json';

interface PointCoord {
  x: number;
  y: number;
}

interface LineCoord {
  p: number;
  x: number;
  y: number;
}

interface FormIdCoords {
  firstName: PointCoord | null;
  lastName: PointCoord | null;
  dob: PointCoord | null;
  province: PointCoord | null;
  spouseFirstName: PointCoord | null;
  spouseNetIncome: PointCoord | null;
  marital: Record<string, PointCoord>;
}

interface FormCoordEntry {
  pages: number;
  lines: Record<string, LineCoord>;
  extra: {
    id?: FormIdCoords;
    surtaxTotal?: LineCoord;
    dividendTaxCredit?: LineCoord;
    taxReduction?: LineCoord;
    healthPremium?: LineCoord;
    totalOntarioTax?: LineCoord;
  };
}

const CRA_COORDS = craFormCoordsRaw as Record<string, FormCoordEntry>;

export type OfficialCraFormId = '5006-r' | '5005-r' | '5006-c' | 'rc381';
export type CraPdfLoader = (formId: OfficialCraFormId, packageYear: 2023 | 2024 | 2025) => Promise<Uint8Array>;

export function resolveOfficialCraPackageYear(taxYear: TaxYear): 2023 | 2024 | 2025 {
  // CRA publishes 2023, 2024, and 2025 official T1 packages; 2026 uses latest 2025 package
  return taxYear === 2026 ? 2025 : taxYear;
}

export function getOfficialCraFormUrl(
  formId: OfficialCraFormId,
  packageYear: 2023 | 2024 | 2025
): string {
  const yy = String(packageYear).slice(2);
  return `/forms/cra/${formId}-${yy}e.pdf`;
}

export async function defaultBrowserCraLoader(
  formId: OfficialCraFormId,
  packageYear: 2023 | 2024 | 2025
): Promise<Uint8Array> {
  const url = getOfficialCraFormUrl(formId, packageYear);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not load official CRA form ${url} (HTTP ${res.status})`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

const COLOR_STAMP_INK = rgb(0, 0, 0);
const COLOR_CRA_NAVY = rgb(0.11, 0.17, 0.29);
const COLOR_RQ_BLUE = rgb(0.05, 0.31, 0.56);
const COLOR_SLATE_900 = rgb(0.07, 0.1, 0.16);
const COLOR_SLATE_600 = rgb(0.35, 0.4, 0.49);
const COLOR_SLATE_200 = rgb(0.86, 0.89, 0.93);
const COLOR_SLATE_100 = rgb(0.95, 0.96, 0.98);
const COLOR_WHITE = rgb(1, 1, 1);

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN_X = 40;
const MARGIN_TOP = 42;
const MARGIN_BOTTOM = 44;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

function sanitizePdfText(text: string): string {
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

function splitDollarsCents(amount: number): { dollars: string; cents: string } {
  const fixed = Math.abs(Number.isFinite(amount) ? amount : 0).toFixed(2);
  const [d, c] = fixed.split('.');
  const formattedDollars = Number(d).toLocaleString('en-CA');
  return {
    dollars: amount < 0 ? `-${formattedDollars}` : formattedDollars,
    cents: c,
  };
}

/**
 * Stamp a monetary value into an official CRA 5-digit line box:
 * CRA line code sits at `x` (width ~23pt); Dollars box is `[x + 37, x + 87]`,
 * vertical divider at `x + 89`, Cents box is `[x + 90, x + 106]`.
 */
function stampCraDollarCents(
  page: PDFPage,
  font: PDFFont,
  coord: { x: number; y: number },
  amount: number
): void {
  const { dollars, cents } = splitDollarsCents(amount);
  const size = 8.5;
  const dollarsWidth = font.widthOfTextAtSize(dollars, size);
  const dollarsRightEdge = coord.x + 86.5;
  const dollarsX = Math.max(coord.x + 36, dollarsRightEdge - dollarsWidth);

  page.drawText(dollars, {
    x: dollarsX,
    y: coord.y + 0.5,
    size,
    font,
    color: COLOR_STAMP_INK,
  });

  const centsWidth = font.widthOfTextAtSize(cents, size);
  const centsCenterX = coord.x + 98 - centsWidth / 2;
  page.drawText(cents, {
    x: centsCenterX,
    y: coord.y + 0.5,
    size,
    font,
    color: COLOR_STAMP_INK,
  });
}

function stampCraPage1Identity(
  page: PDFPage,
  fontBold: PDFFont,
  idCoords: FormIdCoords,
  taxYear: TaxYear,
  packageYear: number,
  taxpayer: TaxpayerInput,
  spouse?: {
    name: string;
    firstName?: string;
    middleName?: string;
    lastName?: string;
    netIncome: number;
  } | null
): void {
  const { firstAndMiddle, last } = getTaxpayerNameParts(taxpayer);

  if (firstAndMiddle && idCoords.firstName) {
    page.drawText(sanitizePdfText(firstAndMiddle.slice(0, 26)), {
      x: idCoords.firstName.x + 2,
      y: idCoords.firstName.y - 14,
      size: 9.5,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  if (last && idCoords.lastName) {
    page.drawText(sanitizePdfText(last.slice(0, 26)), {
      x: idCoords.lastName.x + 2,
      y: idCoords.lastName.y - 14,
      size: 9.5,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  // Birth year into the 4 Year comb boxes under "Date of birth (Year Month Day)"
  if (taxpayer.birthYear >= 1900 && idCoords.dob) {
    const yrStr = String(taxpayer.birthYear);
    const startX = idCoords.dob.x - 20;
    const y = idCoords.dob.y - 25;
    for (let i = 0; i < 4; i++) {
      page.drawText(yrStr[i], {
        x: startX + i * 11.8,
        y,
        size: 9.5,
        font: fontBold,
        color: COLOR_STAMP_INK,
      });
    }
  }

  // Marital status checkbox X
  const maritalHit = idCoords.marital[taxpayer.maritalStatus];
  if (maritalHit) {
    page.drawText('X', {
      x: maritalHit.x - 16.5,
      y: maritalHit.y + 0.5,
      size: 9.5,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  // Dec 31 province of residence
  if (idCoords.province) {
    const provName = taxpayer.residenceProvince === 'QC' ? 'Quebec' : 'Ontario';
    page.drawText(provName, {
      x: idCoords.province.x + 2,
      y: idCoords.province.y - 15,
      size: 9.5,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  // Coupled spouse info
  if (spouse) {
    const spParts = getTaxpayerNameParts(spouse);
    if (spParts.firstAndMiddle && idCoords.spouseFirstName) {
      page.drawText(sanitizePdfText(spParts.firstAndMiddle.slice(0, 24)), {
        x: idCoords.spouseFirstName.x + 2,
        y: idCoords.spouseFirstName.y - 14,
        size: 9.5,
        font: fontBold,
        color: COLOR_STAMP_INK,
      });
    }
    if (idCoords.spouseNetIncome) {
      stampCraDollarCents(page, fontBold, idCoords.spouseNetIncome, spouse.netIncome);
    }
  }

  // Transparent planning notice at top edge (especially if 2026 projected onto 2025 CRA form)
  const note =
    taxYear !== packageYear
      ? `CanTax Studio (${taxYear} estimate populated on latest official ${packageYear} CRA package — Not NETFILE-certified)`
      : `CanTax Studio (${taxYear} calculation populated on official CRA package — Estimation/Planning Copy)`;
  page.drawText(sanitizePdfText(note), {
    x: 28,
    y: 778,
    size: 7,
    font: fontBold,
    color: COLOR_STAMP_INK,
  });
}

/**
 * Load and populate the REAL official CRA T1 Return (5006-R Ontario or 5005-R Quebec)
 * directly from the official canada.ca package PDFs.
 */
export async function generateCraT1Pdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult,
  options?: {
    loader?: CraPdfLoader;
    spouse?: {
      name: string;
      firstName?: string;
      middleName?: string;
      lastName?: string;
      netIncome: number;
    } | null;
  }
): Promise<Uint8Array> {
  const formId: OfficialCraFormId = taxpayer.residenceProvince === 'QC' ? '5005-r' : '5006-r';
  const packageYear = resolveOfficialCraPackageYear(taxYear);
  const loader = options?.loader ?? defaultBrowserCraLoader;
  const rawBytes = await loader(formId, packageYear);

  const doc = await PDFDocument.load(rawBytes);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  const coords = CRA_COORDS[`${formId}-${packageYear}`];

  if (coords?.extra.id && pages[0]) {
    stampCraPage1Identity(
      pages[0],
      fontBold,
      coords.extra.id,
      taxYear,
      packageYear,
      taxpayer,
      options?.spouse
    );
  }

  if (coords) {
    for (const item of result.federal.lines) {
      if (item.amount === 0) continue;
      const loc = coords.lines[item.line];
      if (!loc || !pages[loc.p]) continue;
      stampCraDollarCents(pages[loc.p], fontBold, loc, item.amount);
    }

    // Also populate Line 23400 (Net income before adjustments) and Line 33500/33800 if present
    const extras: [string, number][] = [
      ['23400', result.federal.netIncomeLine23600],
      ['33200', result.federal.medicalAmountLine33099],
    ];
    for (const [lineCode, amount] of extras) {
      if (amount <= 0) continue;
      const loc = coords.lines[lineCode];
      if (loc && pages[loc.p]) {
        stampCraDollarCents(pages[loc.p], fontBold, loc, amount);
      }
    }
  }

  return doc.save();
}

/**
 * Load and populate the REAL official CRA Ontario Form ON428 (5006-C) PDF.
 */
export async function generateOntarioON428Pdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult,
  options?: { loader?: CraPdfLoader }
): Promise<Uint8Array> {
  const packageYear = resolveOfficialCraPackageYear(taxYear);
  const loader = options?.loader ?? defaultBrowserCraLoader;
  const rawBytes = await loader('5006-c', packageYear);

  const doc = await PDFDocument.load(rawBytes);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  const coords = CRA_COORDS[`5006-c-${packageYear}`];

  if (pages[0]) {
    const label = `CanTax Studio — ${taxpayer.name || 'Taxpayer'} (${taxYear} ON428 on official ${packageYear} CRA 5006-C)`;
    pages[0].drawText(sanitizePdfText(label), {
      x: 28,
      y: 778,
      size: 7,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  if (coords && result.ontario) {
    for (const item of result.ontario.lines) {
      if (item.amount === 0) continue;
      const loc = coords.lines[item.line];
      if (!loc || !pages[loc.p]) continue;
      stampCraDollarCents(pages[loc.p], fontBold, loc, item.amount);
    }

    // Also stamp Part C summary rows (Surtax, Dividend Tax Credit, Tax Reduction, OHP, Line 42800)
    const { extra } = coords;
    const summaryStamps: [LineCoord | undefined, number][] = [
      [extra.surtaxTotal, result.ontario.totalSurtax],
      [extra.dividendTaxCredit, result.ontario.dividendTaxCredit],
      [extra.taxReduction, result.ontario.taxReduction],
      [extra.healthPremium, result.ontario.healthPremium],
      [extra.totalOntarioTax, result.ontario.totalOntarioTax],
    ];
    for (const [loc, amount] of summaryStamps) {
      if (loc && amount > 0 && pages[loc.p]) {
        stampCraDollarCents(pages[loc.p], fontBold, loc, amount);
      }
    }
  }

  return doc.save();
}

/**
 * Load and populate the REAL official CRA Form RC381 (CPP/QPP Inter-Provincial Calculation).
 */
export async function generateOfficialCraRc381Pdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult,
  options?: { loader?: CraPdfLoader }
): Promise<Uint8Array> {
  const packageYear = resolveOfficialCraPackageYear(taxYear);
  const loader = options?.loader ?? defaultBrowserCraLoader;
  const rawBytes = await loader('rc381', packageYear);

  const doc = await PDFDocument.load(rawBytes);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  const coords = CRA_COORDS[`rc381-${packageYear}`];
  const cp = result.crossProvince;

  if (pages[0]) {
    const label = `CanTax Studio — ${taxpayer.name || 'Taxpayer'} (${taxYear} RC381 on official ${packageYear} CRA RC381)`;
    pages[0].drawText(sanitizePdfText(label), {
      x: 28,
      y: 778,
      size: 7,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  if (coords) {
    const cppEarnings = taxpayer.t4Slips
      .filter((s) => s.provinceOfEmployment !== 'QC')
      .reduce(
        (sum, s) =>
          sum + (s.box26_cppQppPensionableEarnings > 0 ? s.box26_cppQppPensionableEarnings : s.box14_employmentIncome),
        0
      );
    const qppEarnings = taxpayer.t4Slips
      .filter((s) => s.provinceOfEmployment === 'QC')
      .reduce(
        (sum, s) =>
          sum + (s.box26_cppQppPensionableEarnings > 0 ? s.box26_cppQppPensionableEarnings : s.box14_employmentIncome),
        0
      );

    const rcLines: [string, number][] = [
      ['50339', cppEarnings],
      ['50329', qppEarnings],
      ['50340', cp.cpp1Paid],
      ['50341', cp.cpp2Paid],
      ['50330', cp.qpp1Paid],
      ['50331', cp.qpp2Paid],
    ];

    for (const [code, amount] of rcLines) {
      if (amount <= 0) continue;
      const loc = coords.lines[code];
      if (loc && pages[loc.p]) {
        stampCraDollarCents(pages[loc.p], fontBold, loc, amount);
      }
    }
  }

  return doc.save();
}

// ============================================================================
// Revenu Québec TP-1.D-V & Schedule R Fillable Form Writer
// (Revenu Québec gates automated PDF fetching behind Cloudflare, so we generate
// a crisp official-line fillable TP-1.D-V / Schedule R PDF and also let users
// drop their own downloaded TP-1.D-V PDF to auto-fill its AcroForm fields.)
// ============================================================================

interface FormSection {
  title: string;
  rows: {
    line: string;
    label: string;
    amount: number;
    fieldName: string;
    isBold?: boolean;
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
      this.page.drawRectangle({
        x: MARGIN_X,
        y: this.y - 20,
        width: CONTENT_W,
        height: 20,
        color: spec.headerBg,
      });
      this.page.drawText(
        sanitizePdfText(`${spec.agency} - ${spec.formCode}: ${spec.title} (${spec.taxYear}) - Continued`),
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

    const tpParts = getTaxpayerNameParts(spec.taxpayer);
    drawIdField(
      'FIRST / MIDDLE NAME(S)',
      tpParts.firstAndMiddle || 'Not specified',
      MARGIN_X + 10
    );
    drawIdField('LAST NAME / SURNAME', tpParts.last || 'Not specified', MARGIN_X + 150);
    drawIdField(
      'DEC 31 RESIDENCE',
      spec.taxpayer.residenceProvince === 'QC' ? 'Quebec (QC)' : 'Ontario (ON)',
      MARGIN_X + 295
    );
    drawIdField('BIRTH YEAR', birthLabel, MARGIN_X + 390);
    drawIdField('MARITAL STATUS', maritalLabel.toUpperCase(), MARGIN_X + 455);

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

      if (
        this.y - sectionHeight < MARGIN_BOTTOM &&
        sectionHeight < PAGE_H - MARGIN_TOP - MARGIN_BOTTOM - 40
      ) {
        this.startNewPage(spec, false);
      }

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

        this.page.drawLine({
          start: { x: MARGIN_X, y: rowBottom },
          end: { x: MARGIN_X + CONTENT_W, y: rowBottom },
          thickness: row.isBold ? 0.9 : 0.4,
          color: row.isBold ? rgb(0.65, 0.7, 0.78) : COLOR_SLATE_200,
        });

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
  '199',
  '275',
  '299',
  '399',
  '450',
  '474',
  '479',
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
    });
  }
  return Array.from(map.values());
}

export async function generateQuebecTP1Pdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): Promise<Uint8Array> {
  const writer = await OfficialFormWriter.create();
  writer.addForm({
    agency: 'Revenu Québec',
    formCode: 'TP-1.D-V',
    title: 'Income Tax Return (Revenu Québec TP-1)',
    subtitle: 'Quebec Income, Worker Deduction, Schedule B, Schedule A, Schedule R & Line 454 Transfer',
    accentColor: rgb(0.18, 0.56, 0.85),
    headerBg: COLOR_RQ_BLUE,
    taxYear,
    taxpayer,
    sections: result.quebec ? groupLinesToSections(result.quebec.lines, 'TP1') : [],
  });
  return writer.finalize();
}

export async function generateCrossProvinceSchedulesPdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult,
  options?: { loader?: CraPdfLoader }
): Promise<Uint8Array> {
  // Combine official CRA RC381 PDF with Revenu Québec Schedule R / Line 43800 reconciliation summary
  const rc381Bytes = await generateOfficialCraRc381Pdf(taxYear, taxpayer, result, options);
  const cp = result.crossProvince;

  const summaryWriter = await OfficialFormWriter.create();
  summaryWriter.addForm({
    agency: 'Revenu Québec Schedule R & CRA Cross-Province Summary',
    formCode: 'Schedule R / 43800',
    title: 'ON <-> QC Cross-Province Reconciliation Summary',
    subtitle: `Scenario: ${cp.scenario} · Agencies: ${cp.agenciesToFile.join(' + ')}`,
    accentColor: rgb(0.85, 0.47, 0.02),
    headerBg: COLOR_CRA_NAVY,
    taxYear,
    taxpayer,
    sections: [
      {
        title: 'Form RC381 CPP/QPP & EI Summary',
        rows: [
          { line: '30800', label: 'Allowable base CPP/QPP credit (CRA Line 30800)', amount: cp.allowableTier1Base, fieldName: 'RC381_Line_30800', isBold: true },
          { line: '22215', label: 'Enhanced CPP/QPP deduction (CRA 22215 / TP-1 248)', amount: cp.totalEnhancedDeduction, fieldName: 'RC381_Line_22215', isBold: true },
          { line: '44800', label: 'CPP/QPP overpayment refund (CRA Line 44800)', amount: cp.cppQppOverpayment, fieldName: 'RC381_Line_44800', isBold: true },
          { line: '45000', label: 'EI overpayment refund (CRA Line 45000)', amount: cp.eiOverpayment, fieldName: 'EI_Line_45000', isBold: true },
        ],
      },
      {
        title: 'Revenu Québec Schedule R (QPIP) & CRA Line 43800 <-> TP-1 Line 454',
        rows: [
          { line: '439', label: 'Schedule R QPIP premium payable (TP-1 Line 439)', amount: cp.scheduleRQpipPayable, fieldName: 'SchR_Line_439', isBold: true },
          { line: '31205', label: 'Allowable QPIP credit (CRA Line 31205)', amount: cp.allowableQpipCredit, fieldName: 'SchR_Line_31205', isBold: true },
          { line: '43700', label: 'CRA Line 43700 total income tax deducted', amount: cp.craLine43700TaxDeducted, fieldName: 'CP_Line_43700', isBold: true },
          { line: '43800', label: 'Tax transfer CRA Line 43800 <-> TP-1 Line 454', amount: cp.actualLine43800Transfer, fieldName: 'CP_Line_43800', isBold: true },
        ],
      },
    ],
  });
  const summaryBytes = await summaryWriter.finalize();

  const merged = await PDFDocument.create();
  for (const partBytes of [summaryBytes, rc381Bytes]) {
    const src = await PDFDocument.load(partBytes);
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const p of copied) merged.addPage(p);
  }
  return merged.save();
}

/**
 * Assemble the complete multi-form official filing package PDF:
 * - ON resident: Official CRA 5006-R + Official CRA ON428 (5006-C) [+ Official CRA RC381 if cross-province]
 * - QC resident: Official CRA 5005-R + Revenu Québec TP-1.D-V [+ Schedule R & Official CRA RC381 if cross-province]
 */
export async function generateCompleteFilingPackagePdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult,
  options?: {
    loader?: CraPdfLoader;
    spouse?: {
      name: string;
      firstName?: string;
      middleName?: string;
      lastName?: string;
      netIncome: number;
    } | null;
  }
): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];

  parts.push(await generateCraT1Pdf(taxYear, taxpayer, result, options));

  if (result.ontario) {
    parts.push(await generateOntarioON428Pdf(taxYear, taxpayer, result, options));
  }
  if (result.quebec) {
    parts.push(await generateQuebecTP1Pdf(taxYear, taxpayer, result));
  }
  if (
    result.crossProvince.hasOutOfProvinceEmployment ||
    result.crossProvince.cppQppOverpayment > 0 ||
    result.crossProvince.eiOverpayment > 0 ||
    result.crossProvince.scheduleRQpipPayable > 0
  ) {
    parts.push(await generateCrossProvinceSchedulesPdf(taxYear, taxpayer, result, options));
  }

  const merged = await PDFDocument.create();
  for (const partBytes of parts) {
    const src = await PDFDocument.load(partBytes);
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const p of copied) merged.addPage(p);
  }
  return merged.save();
}

export interface OfficialTemplateFillResult {
  pdfBytes: Uint8Array;
  detectedAgency: 'CRA' | 'Revenu Québec' | 'Mixed';
  totalFields: number;
  matchedFields: { fieldName: string; line: string; value: string }[];
}

export async function fillOfficialGovernmentPdfTemplate(
  templateBytes: Uint8Array | ArrayBuffer,
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): Promise<OfficialTemplateFillResult> {
  const pdfDoc = await PDFDocument.load(templateBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const fields = form.getFields();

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

  let craHints = 0;
  let rqHints = 0;
  for (const f of fields) {
    const n = f.getName();
    if (
      /\b(?:10100|15000|23600|26000|30000|42000|43500|48400|58040|61500)\b/.test(n) ||
      /T1|ON428|RC381/i.test(n)
    ) {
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
  const nameParts = getTaxpayerNameParts(taxpayer);

  for (const field of fields) {
    if (!(field instanceof PDFTextField)) continue;
    const name = field.getName();

    if (/first[_ ]?name|pr[ée]nom/i.test(name) && nameParts.firstAndMiddle) {
      field.setText(nameParts.firstAndMiddle);
      matchedFields.push({ fieldName: name, line: 'FirstName', value: nameParts.firstAndMiddle });
      continue;
    }
    if (/middle[_ ]?name/i.test(name) && nameParts.middle) {
      field.setText(nameParts.middle);
      matchedFields.push({ fieldName: name, line: 'MiddleName', value: nameParts.middle });
      continue;
    }
    if (/last[_ ]?name|surname|nom[_ ]?de[_ ]?famille/i.test(name) && nameParts.last) {
      field.setText(nameParts.last);
      matchedFields.push({ fieldName: name, line: 'LastName', value: nameParts.last });
      continue;
    }
    if (/^(?:taxpayer[_ ]?)?(?:full[_ ]?)?name$/i.test(name) && nameParts.fullName) {
      field.setText(nameParts.fullName);
      matchedFields.push({ fieldName: name, line: 'ID', value: nameParts.fullName });
      continue;
    }
    if (/tax[_ ]?year/i.test(name)) {
      field.setText(String(taxYear));
      matchedFields.push({ fieldName: name, line: 'Year', value: String(taxYear) });
      continue;
    }

    const m5 = name.match(/(?:^|[^0-9])(\d{5})(?:$|[^0-9])/);
    if (m5 && craMap.has(m5[1])) {
      const val = craMap.get(m5[1])!;
      field.setText(val);
      matchedFields.push({ fieldName: name, line: m5[1], value: val });
      continue;
    }

    if (detectedAgency !== 'CRA' || /tp1|rq|ligne|schr/i.test(name)) {
      const m3 =
        name.match(/(?:line|ligne|tp1|schr|l)[_\s.-]*(\d{3})(?:$|[^0-9])/i) ??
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
    // Ignore non-standard font appearance errors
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
