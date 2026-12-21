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
  mailingAddress: PointCoord | null;
  poBox: PointCoord | null;
  rr: PointCoord | null;
  city: PointCoord | null;
  provTerr: PointCoord | null;
  postalCode: PointCoord | null;
  email: PointCoord | null;
  sin: PointCoord | null;
  dob: PointCoord | null;
  langEn: PointCoord | null;
  langFr: PointCoord | null;
  province: PointCoord | null;
  currentProvince: PointCoord | null;
  spouseFirstName: PointCoord | null;
  spouseSin: PointCoord | null;
  spouseNetIncome: PointCoord | null;
  marital: Record<string, PointCoord>;
}

interface FormCoordEntry {
  pages: number;
  lines: Record<string, LineCoord>;
  extra: {
    id?: FormIdCoords;
    phone?: LineCoord;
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

export interface SpousePdfMeta {
  name: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  sin?: string;
  netIncome: number;
}

function drawComb(
  page: PDFPage,
  fontBold: PDFFont,
  chars: string,
  startX: number,
  y: number,
  stepX: number,
  size = 9.5
): void {
  for (let i = 0; i < chars.length; i++) {
    page.drawText(chars[i], {
      x: startX + i * stepX,
      y,
      size,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }
}

function stampCraPage1Identity(
  page: PDFPage,
  fontBold: PDFFont,
  idCoords: FormIdCoords,
  taxYear: TaxYear,
  packageYear: number,
  taxpayer: TaxpayerInput,
  spouse?: SpousePdfMeta | null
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

  // Mailing address, PO Box, RR, City, Prov./Terr., Postal Code, Email
  if (taxpayer.mailingAddress?.trim() && idCoords.mailingAddress) {
    page.drawText(sanitizePdfText(taxpayer.mailingAddress.trim().slice(0, 52)), {
      x: idCoords.mailingAddress.x + 2,
      y: idCoords.mailingAddress.y - 13.5,
      size: 9,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  if (taxpayer.poBox?.trim() && idCoords.poBox) {
    page.drawText(sanitizePdfText(taxpayer.poBox.trim().slice(0, 22)), {
      x: idCoords.poBox.x + 2,
      y: idCoords.poBox.y - 13.5,
      size: 9,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  if (taxpayer.rr?.trim() && idCoords.rr) {
    page.drawText(sanitizePdfText(taxpayer.rr.trim().slice(0, 22)), {
      x: idCoords.rr.x + 2,
      y: idCoords.rr.y - 13.5,
      size: 9,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  if (taxpayer.city?.trim() && idCoords.city) {
    page.drawText(sanitizePdfText(taxpayer.city.trim().slice(0, 24)), {
      x: idCoords.city.x + 2,
      y: idCoords.city.y - 14,
      size: 9,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  const mailProv =
    taxpayer.mailingProvince?.trim() ||
    (taxpayer.city?.trim() || taxpayer.mailingAddress?.trim() ? taxpayer.residenceProvince : '');
  if (mailProv && idCoords.provTerr) {
    page.drawText(sanitizePdfText(mailProv.toUpperCase().slice(0, 4)), {
      x: idCoords.provTerr.x + 2,
      y: idCoords.provTerr.y - 15.5,
      size: 9,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  // 6-character Postal Code comb
  const cleanPostal = (taxpayer.postalCode ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
  if (cleanPostal.length > 0 && idCoords.postalCode) {
    drawComb(page, fontBold, cleanPostal, idCoords.postalCode.x + 2.5, idCoords.postalCode.y - 16, 11.7, 9);
  }

  if (taxpayer.email?.trim() && idCoords.email) {
    page.drawText(sanitizePdfText(taxpayer.email.trim().slice(0, 48)), {
      x: idCoords.email.x + 2,
      y: idCoords.email.y - 14,
      size: 8.5,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  // Optional 9-digit SIN comb
  const cleanSin = (taxpayer.sin ?? '').replace(/\D/g, '').slice(0, 9);
  if (cleanSin.length === 9 && idCoords.sin) {
    drawComb(page, fontBold, cleanSin, idCoords.sin.x + 5, idCoords.sin.y - 35.5, 14.8, 9.5);
  }

  // Date of birth (YYYY MM DD) into 8-digit comb
  if (taxpayer.birthYear >= 1900 && idCoords.dob) {
    const yrStr = String(taxpayer.birthYear).padStart(4, '0');
    const moStr =
      taxpayer.birthMonth && taxpayer.birthMonth >= 1 && taxpayer.birthMonth <= 12
        ? String(taxpayer.birthMonth).padStart(2, '0')
        : '';
    const dyStr =
      taxpayer.birthDay && taxpayer.birthDay >= 1 && taxpayer.birthDay <= 31
        ? String(taxpayer.birthDay).padStart(2, '0')
        : '';
    const startX = 336.3;
    const y = 532.0;
    drawComb(page, fontBold, yrStr, startX, y, 12.0, 9.5);
    if (moStr) drawComb(page, fontBold, moStr, startX + 4 * 12.0, y, 12.0, 9.5);
    if (dyStr) drawComb(page, fontBold, dyStr, startX + 6 * 12.0, y, 12.0, 9.5);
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

  // Language of correspondence checkbox X
  const langTarget = taxpayer.language === 'fr' ? idCoords.langFr : idCoords.langEn;
  if (langTarget) {
    page.drawText('X', {
      x: langTarget.x - 14.5,
      y: langTarget.y + 0.5,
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

  if (taxpayer.currentProvince?.trim() && idCoords.currentProvince) {
    page.drawText(sanitizePdfText(taxpayer.currentProvince.trim().slice(0, 30)), {
      x: idCoords.currentProvince.x + 2,
      y: idCoords.currentProvince.y - 24,
      size: 9,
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
    const cleanSpSin = (spouse.sin ?? '').replace(/\D/g, '').slice(0, 9);
    if (cleanSpSin.length === 9 && idCoords.spouseSin) {
      drawComb(page, fontBold, cleanSpSin, idCoords.spouseSin.x + 4, idCoords.spouseSin.y - 15, 15.1, 9.5);
    }
    if (idCoords.spouseNetIncome) {
      stampCraDollarCents(page, fontBold, idCoords.spouseNetIncome, spouse.netIncome);
    }
  }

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
    spouse?: SpousePdfMeta | null;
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

  // Page 8 Telephone number & Date at bottom of T1
  if (coords?.extra.phone && pages[coords.extra.phone.p]) {
    const p8 = pages[coords.extra.phone.p];
    if (taxpayer.phone?.trim()) {
      p8.drawText(sanitizePdfText(taxpayer.phone.trim().slice(0, 24)), {
        x: 120,
        y: coords.extra.phone.y,
        size: 9,
        font: fontBold,
        color: COLOR_STAMP_INK,
      });
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    p8.drawText(todayStr, {
      x: 64,
      y: formId === '5005-r' ? 218.5 : 191.5,
      size: 9,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  if (coords) {
    const fed = result.federal;
    for (const item of fed.lines) {
      if (item.amount === 0) continue;
      const loc = coords.lines[item.line];
      if (!loc || !pages[loc.p]) continue;
      stampCraDollarCents(pages[loc.p], fontBold, loc, item.amount);
    }

    // Populate ALL computed CRA T1 intermediate & subtotal lines across Pages 3-8
    const totalDeductions = Math.max(0, fed.totalIncomeLine15000 - fed.netIncomeLine23600);
    const creditsBaseSum =
      fed.bpaAmountLine30000 +
      fed.ageAmountLine30100 +
      fed.spousalAmountLine30300 +
      fed.cppQppBaseCreditLine30800 +
      fed.eiCreditLine31200 +
      fed.qpipCreditLine31205 +
      fed.canadaEmploymentLine31260 +
      fed.homeBuyersLine31270 +
      fed.pensionAmountLine31400 +
      fed.tuitionLine32300 +
      fed.medicalAmountLine33099;
    const creditsBeforeDonations = Math.max(
      0,
      fed.totalNonRefundableCreditsLine35000 - fed.donationsCreditLine34900
    );

    const extras: [string, number][] = [
      ['12010', fed.grossedUpNonEligibleDividends],
      ['23300', totalDeductions],
      ['23400', fed.netIncomeLine23600],
      ['33200', fed.medicalAmountLine33099],
      ['33500', creditsBaseSum],
      ['33800', creditsBeforeDonations],
      ['40400', fed.grossFederalTax],
      ['40424', fed.grossFederalTax],
      ['40600', fed.basicFederalTaxLine42900],
      ['41700', fed.basicFederalTaxLine42900],
    ];
    if (formId === '5006-r' && fed.refundLine48400 > 0) {
      extras.push(['46600', fed.refundLine48400]);
    }
    for (const [lineCode, amount] of extras) {
      if (amount <= 0) continue;
      const loc = coords.lines[lineCode];
      if (loc && pages[loc.p]) {
        stampCraDollarCents(pages[loc.p], fontBold, loc, amount);
      }
    }

    // Stamp Step 5 & Step 6 equals/totals boxes (2-3 digit step numbers not in 5-digit line map)
    const taxable = fed.taxableIncomeLine26000;
    const bracketX =
      taxable <= 57375
        ? 116.1
        : taxable <= 114750
          ? 203.1
          : taxable <= 177882
            ? 290.1
            : taxable <= 253414
              ? 377.1
              : 464.1;
    if (pages[4] && taxable > 0) {
      stampCraDollarCents(pages[4], fontBold, { x: bracketX, y: 412.8 }, taxable);
      stampCraDollarCents(pages[4], fontBold, { x: bracketX, y: 321.2 }, fed.grossFederalTax);
    }
    if (pages[5] && creditsBaseSum > 0) {
      stampCraDollarCents(pages[5], fontBold, { x: 464.1, y: 470.5 }, creditsBaseSum);
      stampCraDollarCents(pages[5], fontBold, { x: 464.1, y: 403.0 }, creditsBaseSum);
    }
    if (pages[6] && fed.basicFederalTaxLine42900 > 0) {
      stampCraDollarCents(pages[6], fontBold, { x: 464.1, y: 613.2 }, fed.basicFederalTaxLine42900);
      stampCraDollarCents(pages[6], fontBold, { x: 464.1, y: 586.2 }, fed.basicFederalTaxLine42900);
      stampCraDollarCents(pages[6], fontBold, { x: 464.1, y: 559.2 }, fed.basicFederalTaxLine42900);
    }
    if (pages[7]) {
      const netStep167 = Math.abs(fed.netBalance);
      if (netStep167 > 0) {
        stampCraDollarCents(pages[7], fontBold, { x: 464.1, y: 440.2 }, netStep167);
      }
      if (formId === '5006-r' && fed.refundLine48400 > 0) {
        stampCraDollarCents(pages[7], fontBold, { x: 464.1, y: 338.3 }, fed.refundLine48400);
      }
    }
  }

  // Stamp CRA T1 Page 2 declarations (Elections Canada & Foreign Property Line 26600)
  if (pages[1]) {
    const page2 = pages[1];
    const noX = formId === '5005-r' ? 555 : 552;
    const foreignY = formId === '5005-r' ? 326.5 : 340.0;
    const markYesNo = (val: boolean | undefined, y: number) => {
      if (typeof val !== 'boolean') return;
      page2.drawText('X', {
        x: val ? 504 : noX,
        y,
        size: 10,
        font: fontBold,
        color: COLOR_STAMP_INK,
      });
    };
    markYesNo(taxpayer.canadianCitizen, 665.5);
    if (taxpayer.canadianCitizen === true) {
      markYesNo(taxpayer.electionsCanadaConsent, 626.5);
    }
    markYesNo(taxpayer.foreignPropertyOver100k, foreignY);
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

    const idH = 58;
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
      spec.taxpayer.birthYear >= 1900
        ? [
            String(spec.taxpayer.birthYear),
            spec.taxpayer.birthMonth ? String(spec.taxpayer.birthMonth).padStart(2, '0') : null,
            spec.taxpayer.birthDay ? String(spec.taxpayer.birthDay).padStart(2, '0') : null,
          ]
            .filter(Boolean)
            .join('-')
        : 'Not specified';
    const maritalLabel = spec.taxpayer.maritalStatus.replace('_', '-');

    const drawIdField = (label: string, val: string, x: number, rowOffset = 0) => {
      this.page.drawText(sanitizePdfText(label), {
        x,
        y: this.y - 10 - rowOffset,
        size: 6.5,
        font: this.fontBold,
        color: COLOR_SLATE_600,
      });
      this.page.drawText(sanitizePdfText(val), {
        x,
        y: this.y - 21 - rowOffset,
        size: 8.5,
        font: this.fontBold,
        color: COLOR_SLATE_900,
      });
    };

    const tpParts = getTaxpayerNameParts(spec.taxpayer);
    drawIdField('FIRST / MIDDLE NAME(S)', tpParts.firstAndMiddle || 'Not specified', MARGIN_X + 10, 0);
    drawIdField('LAST NAME / SURNAME', tpParts.last || 'Not specified', MARGIN_X + 150, 0);
    drawIdField(
      'DEC 31 RESIDENCE',
      spec.taxpayer.residenceProvince === 'QC' ? 'Quebec (QC)' : 'Ontario (ON)',
      MARGIN_X + 295,
      0
    );
    drawIdField('DATE OF BIRTH', birthLabel, MARGIN_X + 390, 0);
    drawIdField('MARITAL', maritalLabel.toUpperCase(), MARGIN_X + 462, 0);

    const addrLine = [
      spec.taxpayer.mailingAddress,
      spec.taxpayer.poBox ? `PO Box ${spec.taxpayer.poBox}` : '',
      spec.taxpayer.rr ? `RR ${spec.taxpayer.rr}` : '',
    ]
      .filter(Boolean)
      .join(', ');
    const cityLine = [
      spec.taxpayer.city,
      spec.taxpayer.mailingProvince || (spec.taxpayer.city ? spec.taxpayer.residenceProvince : ''),
      spec.taxpayer.postalCode,
    ]
      .filter(Boolean)
      .join(' ');

    drawIdField('MAILING ADDRESS / PO BOX / RR', (addrLine || 'Not specified').slice(0, 44), MARGIN_X + 10, 28);
    drawIdField('CITY / PROV / POSTAL CODE', (cityLine || 'Not specified').slice(0, 32), MARGIN_X + 250, 28);
    drawIdField(
      'LANGUAGE',
      spec.taxpayer.language === 'fr' ? 'Français' : 'English',
      MARGIN_X + 462,
      28
    );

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

const TP1_25F_LINE_COORDS: Record<string, { p: number; x: number; y: number }[]> = {
  '101': [{ p: 1, x: 515, y: 441.5 }],
  '107': [{ p: 1, x: 515, y: 390.0 }],
  '122': [{ p: 1, x: 515, y: 329.4 }],
  '123': [{ p: 1, x: 515, y: 317.3 }],
  '128': [{ p: 1, x: 515, y: 277.9 }],
  '130': [{ p: 1, x: 515, y: 265.8 }],
  '139': [{ p: 1, x: 515, y: 214.3 }],
  '154': [{ p: 1, x: 515, y: 133.6 }],
  '199': [
    { p: 1, x: 515, y: 109.3 },
    { p: 2, x: 515, y: 718.8 },
  ],
  '201': [{ p: 2, x: 400, y: 706.6 }],
  '205': [{ p: 2, x: 400, y: 694.5 }],
  '214': [{ p: 2, x: 400, y: 638.0 }],
  '215': [{ p: 2, x: 400, y: 625.9 }],
  '231': [{ p: 2, x: 400, y: 561.3 }],
  '248': [{ p: 2, x: 400, y: 435.9 }],
  '250': [{ p: 2, x: 400, y: 419.9 }],
  '256': [{ p: 2, x: 515, y: 383.2 }],
  '275': [{ p: 2, x: 515, y: 348.7 }],
  '279': [{ p: 2, x: 515, y: 285.6 }],
  '299': [{ p: 2, x: 515, y: 140.0 }],
  // Note: Line 350 ($18,571.00) is pre-printed on tp1-25f.pdf Page 4 — do not over-stamp it
  '361': [{ p: 3, x: 515, y: 683.4 }],
  '381': [{ p: 3, x: 400, y: 578.5 }],
  '395': [{ p: 3, x: 515, y: 442.8 }],
  '396': [{ p: 3, x: 515, y: 430.7 }],
  '399': [{ p: 3, x: 515, y: 340.4 }],
  '401': [{ p: 3, x: 515, y: 288.3 }],
  '413': [{ p: 3, x: 515, y: 225.9 }],
  '415': [{ p: 3, x: 400, y: 189.9 }],
  '422': [{ p: 3, x: 400, y: 167.5 }],
  '430': [{ p: 3, x: 515, y: 131.2 }],
  '431': [{ p: 3, x: 515, y: 119.0 }],
  '432': [
    { p: 3, x: 515, y: 96.7 },
    { p: 4, x: 515, y: 723.6 },
  ],
  '439': [{ p: 4, x: 515, y: 650.8 }],
  '447': [{ p: 4, x: 515, y: 571.0 }],
  '450': [{ p: 4, x: 515, y: 558.6 }],
  '451': [{ p: 4, x: 400, y: 518.8 }],
  '454': [{ p: 4, x: 400, y: 446.0 }],
  '462': [{ p: 4, x: 400, y: 357.3 }],
  '470': [{ p: 4, x: 515, y: 287.5 }],
  '474': [{ p: 4, x: 235, y: 243.8 }],
  '475': [{ p: 4, x: 515, y: 243.8 }],
  '478': [{ p: 4, x: 235, y: 199.3 }],
  '479': [{ p: 4, x: 515, y: 199.3 }],
};

export async function generateQuebecTP1Pdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult,
  options?: { rqLoader?: () => Promise<Uint8Array> }
): Promise<Uint8Array> {
  let officialBytes: Uint8Array | null = null;
  try {
    if (options?.rqLoader) {
      officialBytes = await options.rqLoader();
    } else if (typeof window !== 'undefined' && typeof fetch === 'function') {
      const res = await fetch('/forms/rq/tp1-25f.pdf');
      if (res.ok) officialBytes = new Uint8Array(await res.arrayBuffer());
    }
  } catch {
    officialBytes = null;
  }

  if (officialBytes) {
    const doc = await PDFDocument.load(officialBytes, { ignoreEncryption: true });
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const pages = doc.getPages();

    if (pages[0]) {
      const p1 = pages[0];
      const parts = getTaxpayerNameParts(taxpayer);
      if (parts.last) {
        p1.drawText(sanitizePdfText(parts.last.slice(0, 30)), {
          x: 48,
          y: 574,
          size: 9.5,
          font: fontBold,
          color: COLOR_STAMP_INK,
        });
      }
      if (parts.firstAndMiddle) {
        p1.drawText(sanitizePdfText(parts.firstAndMiddle.slice(0, 28)), {
          x: 328,
          y: 574,
          size: 9.5,
          font: fontBold,
          color: COLOR_STAMP_INK,
        });
      }
      const cleanSin = (taxpayer.sin ?? '').replace(/\D/g, '').slice(0, 9);
      if (cleanSin.length === 9) {
        p1.drawText(`${cleanSin.slice(0, 3)} ${cleanSin.slice(3, 6)} ${cleanSin.slice(6, 9)}`, {
          x: 48,
          y: 549,
          size: 9.5,
          font: fontBold,
          color: COLOR_STAMP_INK,
        });
      }
      const dobYear = taxpayer.birthYear >= 1900 ? String(taxpayer.birthYear).padStart(4, '0') : '';
      const dobMonth =
        taxpayer.birthMonth && taxpayer.birthMonth >= 1 && taxpayer.birthMonth <= 12
          ? String(taxpayer.birthMonth).padStart(2, '0')
          : '';
      const dobDay =
        taxpayer.birthDay && taxpayer.birthDay >= 1 && taxpayer.birthDay <= 31
          ? String(taxpayer.birthDay).padStart(2, '0')
          : '';
      if (dobYear) {
        drawComb(p1, fontBold, dobYear, 189.5, 549, 12.0, 9.5);
        if (dobMonth) drawComb(p1, fontBold, dobMonth, 189.5 + 4 * 12.0, 549, 12.0, 9.5);
        if (dobDay) drawComb(p1, fontBold, dobDay, 189.5 + 6 * 12.0, 549, 12.0, 9.5);
      }
      if (taxpayer.mailingAddress?.trim()) {
        p1.drawText(sanitizePdfText(taxpayer.mailingAddress.trim().slice(0, 44)), {
          x: 192,
          y: 454,
          size: 9,
          font: fontBold,
          color: COLOR_STAMP_INK,
        });
      }
      if (taxpayer.city?.trim()) {
        p1.drawText(sanitizePdfText(taxpayer.city.trim().slice(0, 28)), {
          x: 48,
          y: 428,
          size: 9,
          font: fontBold,
          color: COLOR_STAMP_INK,
        });
      }
      const mailProv = (taxpayer.mailingProvince?.trim() || taxpayer.residenceProvince).slice(0, 2).toUpperCase();
      if (mailProv) {
        drawComb(p1, fontBold, mailProv, 449.5, 428, 12.0, 9.0);
      }
      const cleanPostal = (taxpayer.postalCode ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
      if (cleanPostal) {
        drawComb(p1, fontBold, cleanPostal, 503.5, 428, 12.0, 9.0);
      }
    }

    if (result.quebec) {
      const qc = result.quebec;
      const lineValues = new Map<string, number>();
      for (const item of qc.lines) {
        if (item.amount !== 0) lineValues.set(item.line, item.amount);
      }
      // Also populate TP-1 equals/totals lines
      const totalDeductions = Math.max(0, qc.totalIncomeLine199 - qc.netIncomeLine275);
      if (totalDeductions > 0) lineValues.set('256', totalDeductions);
      if (qc.netIncomeLine275 > 0) lineValues.set('279', qc.netIncomeLine275);
      if (qc.taxAfterCredits > 0) lineValues.set('430', qc.taxAfterCredits);
      const totalCreditsWithheld = qc.taxWithheldLine451 + qc.taxTransferredLine454;
      if (totalCreditsWithheld > 0) lineValues.set('470', totalCreditsWithheld);
      if (qc.refundLine474 > 0) lineValues.set('478', qc.refundLine474);
      if (qc.balanceOwingLine479 > 0) lineValues.set('475', qc.balanceOwingLine479);

      for (const [lineCode, amount] of lineValues.entries()) {
        const locs = TP1_25F_LINE_COORDS[lineCode];
        if (!locs) continue;
        for (const loc of locs) {
          if (pages[loc.p]) {
            pages[loc.p].drawText(fmtAmount(amount), {
              x: loc.x,
              y: loc.y,
              size: 8.5,
              font: fontBold,
              color: COLOR_STAMP_INK,
            });
          }
        }
      }
    }

    return doc.save();
  }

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

export async function generateOfficialScheduleRPdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult,
  options?: { rqScheduleRLoader?: () => Promise<Uint8Array> }
): Promise<Uint8Array | null> {
  if (taxpayer.residenceProvince !== 'QC' && result.crossProvince.scheduleRQpipPayable <= 0) {
    return null;
  }
  let bytes: Uint8Array | null = null;
  try {
    if (options?.rqScheduleRLoader) {
      bytes = await options.rqScheduleRLoader();
    } else if (typeof window !== 'undefined' && typeof fetch === 'function') {
      const res = await fetch('/forms/rq/tp1-r-25f.pdf');
      if (res.ok) bytes = new Uint8Array(await res.arrayBuffer());
    }
  } catch {
    bytes = null;
  }
  if (!bytes) return null;

  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.getPages()[0];
  if (!page) return null;

  const parts = getTaxpayerNameParts(taxpayer);
  const headerLabel = [parts.fullName || taxpayer.name, taxpayer.sin ? `SIN: ${taxpayer.sin}` : '', `Tax Year ${taxYear}`]
    .filter(Boolean)
    .join(' · ');
  if (headerLabel) {
    page.drawText(sanitizePdfText(headerLabel.slice(0, 75)), {
      x: 30,
      y: 686,
      size: 8.5,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  const cp = result.crossProvince;
  const outsideQcInsurable = taxpayer.t4Slips
    .filter((s) => s.provinceOfEmployment !== 'QC')
    .reduce(
      (sum, s) =>
        sum +
        (s.box56_qpipInsurableEarnings > 0 ? s.box56_qpipInsurableEarnings : s.box14_employmentIncome),
      0
    );
  const qcInsurable = taxpayer.t4Slips
    .filter((s) => s.provinceOfEmployment === 'QC')
    .reduce(
      (sum, s) =>
        sum +
        (s.box56_qpipInsurableEarnings > 0 ? s.box56_qpipInsurableEarnings : s.box14_employmentIncome),
      0
    );
  const totalInsurable = Math.min(98000, outsideQcInsurable + qcInsurable);
  const qpipPaid = taxpayer.t4Slips.reduce(
    (sum, s) => sum + Math.max(s.box55_qpip, s.rl1BoxH_qpip),
    0
  );

  const schRLines: [number, number][] = [
    [615, outsideQcInsurable], // Line 10
    [592, qcInsurable], // Line 11
    [580, totalInsurable], // Line 12
    [511, cp.scheduleRQpipPayable + qpipPaid], // Line 18
    [489, qpipPaid], // Line 20
    [434, cp.scheduleRQpipPayable], // Line 24 -> TP-1 Line 439
  ];
  for (const [y, val] of schRLines) {
    if (val <= 0) continue;
    page.drawText(fmtAmount(val), {
      x: 515,
      y,
      size: 8.5,
      font: fontBold,
      color: COLOR_STAMP_INK,
    });
  }

  return doc.save();
}

export async function generateCrossProvinceSchedulesPdf(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult,
  options?: { loader?: CraPdfLoader; rqScheduleRLoader?: () => Promise<Uint8Array> }
): Promise<Uint8Array> {
  // Combine official CRA RC381 PDF with official Revenu Québec Schedule R (when applicable) + reconciliation summary
  const rc381Bytes = await generateOfficialCraRc381Pdf(taxYear, taxpayer, result, options);
  const schRBytes = await generateOfficialScheduleRPdf(taxYear, taxpayer, result, options);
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
  for (const partBytes of [summaryBytes, rc381Bytes, ...(schRBytes ? [schRBytes] : [])]) {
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
    spouse?: SpousePdfMeta | null;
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

export interface FieldAuditItem {
  label: string;
  targetBox: string;
  value: string;
  status: 'filled' | 'missing' | 'optional';
}

export interface FilingAuditSummary {
  identityItems: FieldAuditItem[];
  filledIdentityCount: number;
  totalIdentityCount: number;
  craLinesPopulated: number;
  provincialLinesPopulated: number;
  provincialFormLabel: string;
  craFormLabel: string;
}

export function buildFilingAudit(
  taxYear: TaxYear,
  taxpayer: TaxpayerInput,
  result: TaxpayerReturnResult
): FilingAuditSummary {
  const parts = getTaxpayerNameParts(taxpayer);
  const packageYear = resolveOfficialCraPackageYear(taxYear);
  const craFormId: OfficialCraFormId = taxpayer.residenceProvince === 'QC' ? '5005-r' : '5006-r';
  const craCoords = CRA_COORDS[`${craFormId}-${packageYear}`];

  const dobStr =
    taxpayer.birthYear >= 1900
      ? [
          String(taxpayer.birthYear),
          taxpayer.birthMonth ? String(taxpayer.birthMonth).padStart(2, '0') : 'MM?',
          taxpayer.birthDay ? String(taxpayer.birthDay).padStart(2, '0') : 'DD?',
        ].join('-')
      : '';

  const identityItems: FieldAuditItem[] = [
    {
      label: 'First & Middle Name(s)',
      targetBox: 'T1 Page 1 · First name',
      value: parts.firstAndMiddle,
      status: parts.firstAndMiddle ? 'filled' : 'missing',
    },
    {
      label: 'Last Name / Surname',
      targetBox: 'T1 Page 1 · Last name',
      value: parts.last,
      status: parts.last ? 'filled' : 'missing',
    },
    {
      label: 'Date of Birth',
      targetBox: 'T1 Page 1 · YYYY MM DD',
      value: dobStr,
      status: taxpayer.birthYear >= 1900 ? 'filled' : 'missing',
    },
    {
      label: 'Dec 31 Province of Residence',
      targetBox: 'T1 Page 1 · Residence',
      value: taxpayer.residenceProvince === 'QC' ? 'Quebec (QC)' : 'Ontario (ON)',
      status: 'filled',
    },
    {
      label: 'Marital Status',
      targetBox: 'T1 Page 1 · Checkboxes 1–6',
      value: taxpayer.maritalStatus.replace('_', ' '),
      status: 'filled',
    },
    {
      label: 'Language of Correspondence',
      targetBox: 'T1 Page 1 · English / Français',
      value: taxpayer.language === 'fr' ? 'Français' : 'English',
      status: 'filled',
    },
    {
      label: 'Mailing Address',
      targetBox: 'T1 Page 1 · Street / Apt',
      value: taxpayer.mailingAddress ?? '',
      status: taxpayer.mailingAddress?.trim() ? 'filled' : 'missing',
    },
    {
      label: 'PO Box / RR',
      targetBox: 'T1 Page 1 · PO Box & RR',
      value: [
        taxpayer.poBox ? `PO Box ${taxpayer.poBox}` : '',
        taxpayer.rr ? `RR ${taxpayer.rr}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      status: taxpayer.poBox?.trim() || taxpayer.rr?.trim() ? 'filled' : 'optional',
    },
    {
      label: 'City',
      targetBox: 'T1 Page 1 · City',
      value: taxpayer.city ?? '',
      status: taxpayer.city?.trim() ? 'filled' : 'missing',
    },
    {
      label: 'Prov./Terr. & Postal Code',
      targetBox: 'T1 Page 1 · Prov & 6-char comb',
      value: [
        taxpayer.mailingProvince || (taxpayer.city ? taxpayer.residenceProvince : ''),
        taxpayer.postalCode ?? '',
      ]
        .filter(Boolean)
        .join(' '),
      status: taxpayer.postalCode?.trim() ? 'filled' : 'missing',
    },
    {
      label: 'Email & Telephone',
      targetBox: 'T1 Page 1 Email / Page 8 Phone',
      value: [taxpayer.email ?? '', taxpayer.phone ?? ''].filter(Boolean).join(' · '),
      status: taxpayer.email?.trim() || taxpayer.phone?.trim() ? 'filled' : 'optional',
    },
    {
      label: 'SIN (Optional · Local Only)',
      targetBox: 'T1 Page 1 · 9-digit SIN comb',
      value: taxpayer.sin?.replace(/\D/g, '').length === 9 ? '•••-•••-' + taxpayer.sin.replace(/\D/g, '').slice(-3) : '',
      status: taxpayer.sin?.replace(/\D/g, '').length === 9 ? 'filled' : 'optional',
    },
  ];

  const craLinesPopulated = result.federal.lines.filter(
    (l) => l.amount !== 0 && Boolean(craCoords?.lines[l.line])
  ).length;

  const provincialLinesPopulated = result.ontario
    ? result.ontario.lines.filter((l) => l.amount !== 0).length
    : result.quebec
      ? result.quebec.lines.filter((l) => l.amount !== 0).length
      : 0;

  return {
    identityItems,
    filledIdentityCount: identityItems.filter((i) => i.status === 'filled').length,
    totalIdentityCount: identityItems.length,
    craLinesPopulated,
    provincialLinesPopulated,
    craFormLabel:
      taxpayer.residenceProvince === 'QC'
        ? `CRA T1 General (5005-R · ${packageYear} official package)`
        : `CRA T1 General (5006-R · ${packageYear} official package)`,
    provincialFormLabel: result.ontario
      ? `Ontario ON428 (5006-C · ${packageYear} official package)`
      : `Revenu Québec TP-1.D-V (${taxYear} fillable official-line package)`,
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
