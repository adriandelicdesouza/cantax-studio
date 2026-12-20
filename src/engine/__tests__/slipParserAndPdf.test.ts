import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  applyParsedDocumentsToHousehold,
  calculateHouseholdReturn,
  createBlankHousehold,
  getPresetById,
  getTaxpayerNameParts,
  parseCsvTaxDocument,
  parseTaxDocumentText,
} from '../index';
import {
  buildFilingAudit,
  fillOfficialGovernmentPdfTemplate,
  generateCompleteFilingPackagePdf,
  generateCraT1Pdf,
  generateCrossProvinceSchedulesPdf,
  generateOntarioON428Pdf,
  generateQuebecTP1Pdf,
  type CraPdfLoader,
} from '../../utils/craRqPdf';

const localDiskCraLoader: CraPdfLoader = async (formId, packageYear) => {
  const yy = String(packageYear).slice(2);
  const fullPath = path.resolve(process.cwd(), 'public', 'forms', 'cra', `${formId}-${yy}e.pdf`);
  const buf = await fs.readFile(fullPath);
  return new Uint8Array(buf);
};

describe('Document Drag-and-Drop Slip Parser & Autofill', () => {
  it('parses an Ontario T4 PDF text and autofills a blank household', () => {
    const sampleT4 = `
      T4 Statement of Remuneration Paid
      Tax Year: 2025
      Employer's name: Ottawa Tech Corp
      Last name: Tremblay
      First name: Alex
      123 Rue Laurier, Gatineau QC J8X 3A1
      Box 10 Province of employment: ON
      Box 14 Employment income: $98,000.00
      Box 16 Employee's CPP contributions: $4,034.10
      Box 16A Employee's second CPP contributions: $396.00
      Box 18 Employee's EI premiums: $1,077.48
      Box 22 Income tax deducted: $22,500.00
      Box 24 EI insurable earnings: $65,700.00
      Box 26 CPP/QPP pensionable earnings: $81,200.00
    `;

    const parsed = parseTaxDocumentText('2025-T4-OttawaTech.pdf', sampleT4);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].docType).toBe('T4');
    expect(parsed[0].detectedTaxYear).toBe(2025);
    expect(parsed[0].detectedName).toBe('Alex Tremblay');
    expect(parsed[0].detectedProvince).toBe('QC');

    const blank = createBlankHousehold();
    const updated = applyParsedDocumentsToHousehold(blank, parsed, 'primary', {
      updateTaxYear: true,
    });

    expect(updated.primary.name).toBe('Alex Tremblay');
    expect(updated.primary.residenceProvince).toBe('QC');
    expect(updated.primary.mailingAddress).toBe('123 Rue Laurier');
    expect(updated.primary.city).toBe('Gatineau');
    expect(updated.primary.postalCode).toBe('J8X 3A1');
    expect(updated.primary.t4Slips).toHaveLength(1);

    const calcRes = calculateHouseholdReturn(updated);
    const audit = buildFilingAudit(2025, updated.primary, calcRes.primary);
    expect(audit.filledIdentityCount).toBeGreaterThanOrEqual(7);
    expect(audit.craLinesPopulated).toBeGreaterThan(5);
    const t4 = updated.primary.t4Slips[0];
    expect(t4.employerName).toBe('Ottawa Tech Corp');
    expect(t4.provinceOfEmployment).toBe('ON');
    expect(t4.box14_employmentIncome).toBe(98000);
    expect(t4.box16_cpp).toBe(4034.1);
    expect(t4.box16A_cpp2).toBe(396);
    expect(t4.box18_ei).toBe(1077.48);
    expect(t4.box22_incomeTaxDeducted).toBe(22500);
  });

  it('links standalone Relevé 1 (RL-1) with French formatting onto an existing QC T4 slip', () => {
    const t4Text = `
      T4 Statement of Remuneration Paid 2025
      Employer's name: Gatineau Aerospace Inc.
      Box 10: QC
      Box 14 Employment income: 92,000.00
      Box 17 QPP contributions: 4,339.20
      Box 18 EI premiums: 860.67
      Box 22 Income tax deducted: 11,200.00
    `;
    const rl1Text = `
      Relevé 1 — Revenus d'emploi et revenus divers 2025
      Nom de l'employeur: Gatineau Aerospace Inc.
      Case A Revenus d'emploi: 92 000,00
      Case B.A Cotisations au RRQ: 4 339,20
      Case C Cotisations à l'assurance-emploi: 860,67
      Case E Impôt du Québec retenu: 13 800,00
      Case H Cotisation au RQAP: 484,12
      Case J Régime privé d'assurance maladie: 2 400,00
    `;

    const docs = [
      ...parseTaxDocumentText('t4.pdf', t4Text),
      ...parseTaxDocumentText('rl1.pdf', rl1Text),
    ];

    const merged = applyParsedDocumentsToHousehold(createBlankHousehold(), docs, 'primary');
    expect(merged.primary.t4Slips).toHaveLength(1);
    const slip = merged.primary.t4Slips[0];
    expect(slip.hasRL1).toBe(true);
    expect(slip.rl1BoxE_quebecTaxDeducted).toBe(13800);
    expect(slip.rl1BoxH_qpip).toBe(484.12);
    expect(slip.rl1BoxJ_privateHealthPlan).toBe(2400);
  });

  it('parses T5, T5008 brokerage CSV, RRSP/FHSA, NOA, T2202, and Donation receipts', () => {
    const t5Docs = parseTaxDocumentText(
      't5-broker.pdf',
      `T5 Statement of Investment Income 2025
       Payer's name: Maple Brokerage
       Box 13 Interest from Canadian sources: $1,250.00
       Box 24 Actual amount of eligible dividends: $4,000.00
       Box 10 Actual amount of dividends other than eligible: $1,500.00`
    );
    const csvDocs = parseCsvTaxDocument(
      'trades-2025.csv',
      `Security,Cost Base (ACB),Proceeds,Commission
XEQT.TO,20000.00,30000.00,10.00
VFV.TO,5000.00,6200.00,5.00`
    );
    const noaDocs = parseTaxDocumentText(
      'NOA-2024.pdf',
      `Canada Revenue Agency Notice of Assessment
       Your 2025 RRSP deduction limit is: $28,450.00`
    );
    const fhsaDocs = parseTaxDocumentText(
      'T4FHSA-2025.pdf',
      `T4FHSA First Home Savings Account Statement
       Box 18 Contributions: $8,000.00`
    );
    const t2202Docs = parseTaxDocumentText(
      'T2202-2025.pdf',
      `T2202 Tuition and Enrolment Certificate
       Total eligible tuition fees: $6,400.00`
    );
    const donDocs = parseTaxDocumentText(
      'charity-receipt.pdf',
      `Official Donation Receipt for Income Tax Purposes
       Eligible amount of gift: $750.00`
    );

    const household = applyParsedDocumentsToHousehold(
      createBlankHousehold(),
      [...t5Docs, ...csvDocs, ...noaDocs, ...fhsaDocs, ...t2202Docs, ...donDocs],
      'primary'
    );

    expect(household.primary.t5Slips[0].box13_interest).toBe(1250);
    expect(household.primary.t5Slips[0].box24_actualEligibleDividends).toBe(4000);
    expect(household.primary.t5008Slips).toHaveLength(2);
    expect(household.primary.t5008Slips[0].box21_proceeds).toBe(30000);
    expect(household.primary.rrspDeductionLimit).toBe(28450);
    expect(household.primary.fhsaContribution).toBe(8000);
    expect(household.primary.eligibleTuition).toBe(6400);
    expect(household.primary.charitableDonations).toBe(750);
  });
});

describe('Official CRA & Revenu Québec PDF Package Output', () => {
  it('populates real official CRA 5005-R (8 pages), Revenu Québec TP-1, and CRA RC381 PDFs for QC commuter', async () => {
    const input = getPresetById('qc-live-on-work');
    const result = calculateHouseholdReturn(input);

    const t1Bytes = await generateCraT1Pdf(input.taxYear, input.primary, result.primary, {
      loader: localDiskCraLoader,
    });
    const t1Doc = await PDFDocument.load(t1Bytes);
    expect(t1Doc.getPageCount()).toBe(8); // Official CRA 5005-R has 8 pages

    const tp1Bytes = await generateQuebecTP1Pdf(input.taxYear, input.primary, result.primary);
    const tp1Doc = await PDFDocument.load(tp1Bytes);
    const tp1Form = tp1Doc.getForm();
    expect(tp1Form.getTextField('TP1_Line_101').getText()).toBe('98,000.00');
    expect(tp1Form.getTextField('TP1_Line_454').getText()).toBe(
      result.primary.quebec!.taxTransferredLine454.toLocaleString('en-CA', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );

    const crossBytes = await generateCrossProvinceSchedulesPdf(
      input.taxYear,
      input.primary,
      result.primary,
      { loader: localDiskCraLoader }
    );
    const crossDoc = await PDFDocument.load(crossBytes);
    expect(crossDoc.getPageCount()).toBeGreaterThanOrEqual(22); // 1 summary + 21 official RC381 pages

    const pkgBytes = await generateCompleteFilingPackagePdf(
      input.taxYear,
      input.primary,
      result.primary,
      { loader: localDiskCraLoader }
    );
    const pkgDoc = await PDFDocument.load(pkgBytes);
    expect(pkgDoc.getPageCount()).toBeGreaterThanOrEqual(30);
  });

  it('populates real official CRA 5006-R (8 pages) and Ontario ON428 5006-C (4 pages) for ON resident across 2023–2026', async () => {
    const base = getPresetById('on-family');
    for (const taxYear of [2023, 2024, 2025, 2026] as const) {
      const input = { ...base, taxYear };
      const result = calculateHouseholdReturn(input);

      const t1Bytes = await generateCraT1Pdf(taxYear, input.primary, result.primary, {
        loader: localDiskCraLoader,
        spouse: { name: input.spouse.name, netIncome: result.spouse!.netIncome },
      });
      const t1Doc = await PDFDocument.load(t1Bytes);
      expect(t1Doc.getPageCount()).toBe(8);

      const onBytes = await generateOntarioON428Pdf(taxYear, input.primary, result.primary, {
        loader: localDiskCraLoader,
      });
      const onDoc = await PDFDocument.load(onBytes);
      expect(onDoc.getPageCount()).toBe(4);
    }
  });

  it('preserves multi-word surnames and middle names across T4 import and PDF template filling (Issue #1)', async () => {
    const t4Text = `
      T4 Statement of Remuneration Paid 2025
      Employer's name: Federal Agency
      Last name: Delic de Souza
      First name: Adrian
      Middle name: M.
      Box 10: ON
      Box 14 Employment income: $85,000.00
    `;
    const parsed = parseTaxDocumentText('t4-adrian.pdf', t4Text);
    expect(parsed[0].detectedFirstName).toBe('Adrian');
    expect(parsed[0].detectedMiddleName).toBe('M.');
    expect(parsed[0].detectedLastName).toBe('Delic de Souza');

    const household = applyParsedDocumentsToHousehold(createBlankHousehold(), parsed, 'primary');
    const parts = getTaxpayerNameParts(household.primary);
    expect(parts.first).toBe('Adrian');
    expect(parts.middle).toBe('M.');
    expect(parts.last).toBe('Delic de Souza');
    expect(parts.firstAndMiddle).toBe('Adrian M.');
    expect(parts.fullName).toBe('Adrian M. Delic de Souza');

    // Verify official PDF AcroForm template filling places first+middle and compound last name cleanly
    const template = await PDFDocument.create();
    const page = template.addPage([612, 792]);
    const form = template.getForm();
    for (const [idx, fieldName] of ['FirstName', 'LastName', 'f1_Line10100'].entries()) {
      const f = form.createTextField(fieldName);
      f.addToPage(page, { x: 50, y: 700 - idx * 30, width: 180, height: 20 });
    }
    const res = calculateHouseholdReturn(household);
    const filled = await fillOfficialGovernmentPdfTemplate(
      await template.save(),
      2025,
      household.primary,
      res.primary
    );
    const verifyDoc = await PDFDocument.load(filled.pdfBytes);
    const verifyForm = verifyDoc.getForm();
    expect(verifyForm.getTextField('FirstName').getText()).toBe('Adrian M.');
    expect(verifyForm.getTextField('LastName').getText()).toBe('Delic de Souza');
    expect(verifyForm.getTextField('f1_Line10100').getText()).toBe('85,000.00');
  });

  it('auto-fills an external official CRA / Revenu Québec AcroForm PDF template by line number', async () => {
    // Construct a mock official CRA + RQ AcroForm PDF template
    const template = await PDFDocument.create();
    const page = template.addPage([612, 792]);
    const form = template.getForm();

    for (const [idx, fieldName] of [
      'TaxpayerName',
      'f1_Line10100',
      'f1_Line15000',
      'f1_Line43500',
      'TP1_Ligne_101',
      'TP1_Ligne_450',
    ].entries()) {
      const f = form.createTextField(fieldName);
      f.addToPage(page, { x: 50, y: 700 - idx * 30, width: 150, height: 20 });
    }
    const templateBytes = await template.save();

    const input = getPresetById('qc-live-on-work');
    const result = calculateHouseholdReturn(input);

    const filled = await fillOfficialGovernmentPdfTemplate(
      templateBytes,
      input.taxYear,
      input.primary,
      result.primary
    );

    expect(filled.matchedFields.length).toBe(6);

    const verifyDoc = await PDFDocument.load(filled.pdfBytes);
    const verifyForm = verifyDoc.getForm();
    expect(verifyForm.getTextField('TaxpayerName').getText()).toBe('Alex Tremblay');
    expect(verifyForm.getTextField('f1_Line10100').getText()).toBe('98,000.00');
    expect(verifyForm.getTextField('TP1_Ligne_101').getText()).toBe('98,000.00');
  });
});
