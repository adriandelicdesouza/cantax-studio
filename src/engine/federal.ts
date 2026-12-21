import { calcProgressiveTax, round2 } from './math';
import { calculateFederalBPA, getTaxTable } from './taxTables';
import type {
  CrossProvinceReport,
  FederalT1Result,
  LineItem,
  TaxYear,
  TaxpayerInput,
} from './types';

export interface SlipIncomeSummary {
  employmentIncome: number;
  rppContribution: number;
  unionDues: number;
  pensionIncome: number;
  otherT4aIncome: number;
  interestIncome: number;
  actualEligibleDividends: number;
  actualNonEligibleDividends: number;
  grossedUpEligibleDividends: number;
  grossedUpNonEligibleDividends: number;
  totalTaxableDividends: number;
  foreignIncome: number;
  foreignTaxPaid: number;
  interestAndForeignIncome: number;
  netCapitalGains: number;
  taxableCapitalGains: number;
  otherTrustIncome: number;
  otherIncome: number;
}

export function extractSlipIncomeSummary(
  taxpayer: TaxpayerInput,
  taxYear: TaxYear
): SlipIncomeSummary {
  const { federal: fed } = getTaxTable(taxYear);

  const grossEmploymentIncome = taxpayer.t4Slips.reduce(
    (sum, t4) => sum + Math.max(0, t4.box14_employmentIncome),
    0
  );
  const wageLossOffset = Math.max(0, taxpayer.wageLossReplacementContributions ?? 0);
  const employmentIncome = round2(Math.max(0, grossEmploymentIncome - wageLossOffset));
  const rppContribution = round2(
    taxpayer.t4Slips.reduce((sum, t4) => sum + Math.max(0, t4.box20_rpp), 0)
  );
  const unionDues = round2(
    taxpayer.t4Slips.reduce((sum, t4) => sum + Math.max(0, t4.box44_unionDues), 0)
  );

  const pensionIncome = round2(
    taxpayer.t4aSlips.reduce((sum, s) => sum + Math.max(0, s.box16_pension), 0)
  );
  const otherT4aIncome = round2(
    taxpayer.t4aSlips.reduce(
      (sum, s) =>
        sum +
        Math.max(0, s.box20_selfEmployedCommissions) +
        Math.max(0, s.box28_otherIncome) +
        Math.max(0, s.box48_feesForServices),
      0
    )
  );

  const interestIncome = round2(
    taxpayer.t5Slips.reduce((sum, s) => sum + Math.max(0, s.box13_interest), 0)
  );
  const actualEligibleDividends = round2(
    taxpayer.t5Slips.reduce((sum, s) => sum + Math.max(0, s.box24_actualEligibleDividends), 0) +
      taxpayer.t3Slips.reduce((sum, s) => sum + Math.max(0, s.box49_actualEligibleDividends), 0)
  );
  const actualNonEligibleDividends = round2(
    taxpayer.t5Slips.reduce((sum, s) => sum + Math.max(0, s.box10_actualNonEligibleDividends), 0) +
      taxpayer.t3Slips.reduce((sum, s) => sum + Math.max(0, s.box23_actualNonEligibleDividends), 0)
  );
  const grossedUpEligibleDividends = round2(
    actualEligibleDividends * fed.eligibleDividendGrossUp
  );
  const grossedUpNonEligibleDividends = round2(
    actualNonEligibleDividends * fed.nonEligibleDividendGrossUp
  );
  const totalTaxableDividends = round2(
    grossedUpEligibleDividends + grossedUpNonEligibleDividends
  );

  const foreignIncome = round2(
    taxpayer.t5Slips.reduce((sum, s) => sum + Math.max(0, s.box15_foreignIncome), 0) +
      taxpayer.t3Slips.reduce((sum, s) => sum + Math.max(0, s.box25_foreignNonBusinessIncome), 0)
  );
  const foreignTaxPaid = round2(
    taxpayer.t5Slips.reduce((sum, s) => sum + Math.max(0, s.box16_foreignTaxPaid), 0) +
      taxpayer.t3Slips.reduce((sum, s) => sum + Math.max(0, s.box34_foreignNonBusinessTax), 0)
  );
  const interestAndForeignIncome = round2(interestIncome + foreignIncome);

  const t5008NetGains = taxpayer.t5008Slips.reduce(
    (sum, s) => sum + (s.box21_proceeds - s.box20_costBase - s.outlaysExpenses),
    0
  );
  const t3CapitalGains = taxpayer.t3Slips.reduce(
    (sum, s) => sum + Math.max(0, s.box21_capitalGains),
    0
  );
  const netCapitalGains = round2(Math.max(0, t5008NetGains + t3CapitalGains));
  const taxableCapitalGains = round2(netCapitalGains * fed.capitalGainsInclusionRate);

  const otherTrustIncome = round2(
    taxpayer.t3Slips.reduce((sum, s) => sum + Math.max(0, s.box26_otherIncome), 0)
  );
  const otherIncome = round2(otherT4aIncome + otherTrustIncome);

  return {
    employmentIncome,
    rppContribution,
    unionDues,
    pensionIncome,
    otherT4aIncome,
    interestIncome,
    actualEligibleDividends,
    actualNonEligibleDividends,
    grossedUpEligibleDividends,
    grossedUpNonEligibleDividends,
    totalTaxableDividends,
    foreignIncome,
    foreignTaxPaid,
    interestAndForeignIncome,
    netCapitalGains,
    taxableCapitalGains,
    otherTrustIncome,
    otherIncome,
  };
}

export interface FederalCalcContext {
  taxYear: TaxYear;
  age: number;
  crossProvince: CrossProvinceReport;
  pensionSplitIn: number;
  pensionSplitOut: number;
  spouseNetIncome: number | null;
  claimSpousalAmount: boolean;
  claimedMedicalExpenses: number;
  claimedCharitableDonations: number;
  provincialTaxLine42800: number;
}

export interface FederalNetIncomePreview {
  summary: SlipIncomeSummary;
  totalIncomeLine15000: number;
  rrspDeduction: number;
  fhsaDeduction: number;
  totalDeductions: number;
  netIncomeLine23600: number;
  taxableIncomeLine26000: number;
  eligiblePensionAfterSplit: number;
}

export function computeFederalNetIncome(
  taxpayer: TaxpayerInput,
  taxYear: TaxYear,
  crossProvince: CrossProvinceReport,
  pensionSplitIn: number,
  pensionSplitOut: number
): FederalNetIncomePreview {
  const { federal: fed } = getTaxTable(taxYear);
  const summary = extractSlipIncomeSummary(taxpayer, taxYear);

  const totalIncomeLine15000 = round2(
    summary.employmentIncome +
      summary.pensionIncome +
      pensionSplitIn +
      summary.totalTaxableDividends +
      summary.interestAndForeignIncome +
      summary.taxableCapitalGains +
      summary.otherIncome
  );

  const rrspDeduction = round2(
    Math.min(
      Math.max(0, taxpayer.rrspContribution),
      Math.max(0, taxpayer.rrspDeductionLimit),
      fed.rrspDollarLimit
    )
  );
  const fhsaDeduction = round2(
    Math.min(
      Math.max(0, taxpayer.fhsaContribution),
      Math.max(0, taxpayer.fhsaAnnualRoom),
      fed.fhsaAnnualLimit
    )
  );

  const totalDeductions = round2(
    summary.rppContribution +
      rrspDeduction +
      fhsaDeduction +
      pensionSplitOut +
      summary.unionDues +
      Math.max(0, taxpayer.childcareExpenses) +
      Math.max(0, taxpayer.movingExpenses) +
      Math.max(0, taxpayer.carryingCharges) +
      crossProvince.totalEnhancedDeduction +
      Math.max(0, taxpayer.otherDeductions)
  );

  const netIncomeLine23600 = round2(Math.max(0, totalIncomeLine15000 - totalDeductions));
  const taxableIncomeLine26000 = netIncomeLine23600;
  const eligiblePensionAfterSplit = round2(
    Math.max(0, summary.pensionIncome - pensionSplitOut) + pensionSplitIn
  );

  return {
    summary,
    totalIncomeLine15000,
    rrspDeduction,
    fhsaDeduction,
    totalDeductions,
    netIncomeLine23600,
    taxableIncomeLine26000,
    eligiblePensionAfterSplit,
  };
}

export function calculateFederalT1(
  taxpayer: TaxpayerInput,
  ctx: FederalCalcContext
): FederalT1Result {
  const { federal: fed } = getTaxTable(ctx.taxYear);
  const preview = computeFederalNetIncome(
    taxpayer,
    ctx.taxYear,
    ctx.crossProvince,
    ctx.pensionSplitIn,
    ctx.pensionSplitOut
  );
  const {
    summary,
    totalIncomeLine15000,
    rrspDeduction,
    fhsaDeduction,
    netIncomeLine23600,
    taxableIncomeLine26000,
    eligiblePensionAfterSplit,
  } = preview;

  const grossFederalTax = calcProgressiveTax(taxableIncomeLine26000, fed.brackets);

  // Non-refundable tax credits
  const bpaAmountLine30000 = calculateFederalBPA(netIncomeLine23600, ctx.taxYear);
  const ageAmountLine30100 =
    ctx.age >= 65
      ? round2(
          Math.max(
            0,
            fed.ageAmountMax - Math.max(0, netIncomeLine23600 - fed.ageAmountThreshold) * 0.15
          )
        )
      : 0;
  const spousalAmountLine30300 =
    ctx.claimSpousalAmount && ctx.spouseNetIncome !== null
      ? round2(Math.max(0, bpaAmountLine30000 - ctx.spouseNetIncome))
      : 0;

  const cppQppBaseCreditLine30800 = ctx.crossProvince.allowableTier1Base;
  const eiCreditLine31200 = round2(
    Math.min(ctx.crossProvince.totalEiPaid, ctx.crossProvince.requiredEi)
  );
  const qpipCreditLine31205 = ctx.crossProvince.allowableQpipCredit;
  const canadaEmploymentLine31260 = round2(
    Math.min(summary.employmentIncome, fed.canadaEmploymentMax)
  );
  const homeBuyersLine31270 = taxpayer.homeBuyersAmount ? fed.homeBuyersAmount : 0;
  const pensionAmountLine31400 = round2(
    Math.min(eligiblePensionAfterSplit, fed.pensionAmountMax)
  );
  const tuitionLine32300 = round2(Math.max(0, taxpayer.eligibleTuition));

  const medicalThreshold = Math.min(fed.medicalMaxThreshold, netIncomeLine23600 * 0.03);
  const medicalAmountLine33099 = round2(Math.max(0, ctx.claimedMedicalExpenses - medicalThreshold));

  const baseCreditAmounts = round2(
    bpaAmountLine30000 +
      ageAmountLine30100 +
      spousalAmountLine30300 +
      cppQppBaseCreditLine30800 +
      eiCreditLine31200 +
      qpipCreditLine31205 +
      canadaEmploymentLine31260 +
      homeBuyersLine31270 +
      pensionAmountLine31400 +
      tuitionLine32300 +
      medicalAmountLine33099
  );

  // Donations (Line 34900)
  const donations = Math.max(0, ctx.claimedCharitableDonations);
  const donationsFirst200 = Math.min(200, donations);
  const donationsExcess = Math.max(0, donations - 200);
  const topBracketFloor = fed.brackets[3].upTo;
  const incomeAboveTopBracket = Math.max(0, taxableIncomeLine26000 - topBracketFloor);
  const donationsAt33 = Math.min(donationsExcess, incomeAboveTopBracket);
  const donationsAt29 = Math.max(0, donationsExcess - donationsAt33);
  const donationsCreditLine34900 = round2(
    donationsFirst200 * fed.creditRate + donationsAt33 * 0.33 + donationsAt29 * 0.29
  );

  const totalNonRefundableCreditsLine35000 = round2(
    baseCreditAmounts * fed.creditRate + donationsCreditLine34900
  );

  const dividendTaxCreditLine40425 = round2(
    summary.grossedUpEligibleDividends * fed.eligibleDividendDtcRate +
      summary.grossedUpNonEligibleDividends * fed.nonEligibleDividendDtcRate
  );

  const taxBeforeFTC = round2(
    Math.max(0, grossFederalTax - totalNonRefundableCreditsLine35000 - dividendTaxCreditLine40425)
  );
  const foreignTaxCreditLine40500 =
    summary.foreignTaxPaid > 0 && summary.foreignIncome > 0
      ? round2(
          Math.min(
            summary.foreignTaxPaid,
            taxBeforeFTC * Math.min(1, summary.foreignIncome / Math.max(1, netIncomeLine23600))
          )
        )
      : 0;

  const basicFederalTaxLine42900 = round2(Math.max(0, taxBeforeFTC - foreignTaxCreditLine40500));
  const quebecAbatementLine44000 =
    taxpayer.residenceProvince === 'QC'
      ? round2(basicFederalTaxLine42900 * fed.quebecAbatementRate)
      : 0;
  const netFederalTaxLine42000 = round2(
    Math.max(0, basicFederalTaxLine42900 - quebecAbatementLine44000)
  );

  const provincialTaxLine42800 =
    taxpayer.residenceProvince === 'ON' ? round2(ctx.provincialTaxLine42800) : 0;
  const totalPayableLine43500 = round2(netFederalTaxLine42000 + provincialTaxLine42800);

  const taxDeductedLine43700 = ctx.crossProvince.craLine43700TaxDeducted;
  const taxTransferLine43800 = ctx.crossProvince.actualLine43800Transfer;
  const cppQppOverpaymentLine44800 = ctx.crossProvince.cppQppOverpayment;
  const eiOverpaymentLine45000 = ctx.crossProvince.eiOverpayment;

  const totalCreditsLine48200 = round2(
    taxDeductedLine43700 -
      taxTransferLine43800 +
      cppQppOverpaymentLine44800 +
      eiOverpaymentLine45000
  );

  const netBalance = round2(totalCreditsLine48200 - totalPayableLine43500);
  const refundLine48400 = round2(Math.max(0, netBalance));
  const balanceOwingLine48500 = round2(Math.max(0, -netBalance));

  const lines: LineItem[] = [
    // Total Income
    {
      line: '10100',
      label: 'Employment income',
      amount: summary.employmentIncome,
      section: 'Total Income',
      note:
        ctx.crossProvince.rl1BoxJPrivateHealthBenefit > 0
          ? 'Excludes RL-1 Box J (Quebec-only taxable benefit)'
          : undefined,
    },
    { line: '11500', label: 'Other pensions and superannuation', amount: summary.pensionIncome, section: 'Total Income' },
    { line: '11600', label: 'Elected split-pension amount received', amount: ctx.pensionSplitIn, section: 'Total Income' },
    { line: '12000', label: 'Taxable amount of dividends (eligible & non-eligible)', amount: summary.totalTaxableDividends, section: 'Total Income' },
    { line: '12100', label: 'Interest and other investment income', amount: summary.interestAndForeignIncome, section: 'Total Income' },
    { line: '12700', label: 'Taxable capital gains (50% inclusion)', amount: summary.taxableCapitalGains, section: 'Total Income' },
    { line: '13000', label: 'Other income (T4A & T3)', amount: summary.otherIncome, section: 'Total Income' },
    { line: '15000', label: 'Total income', amount: totalIncomeLine15000, section: 'Total Income' },

    // Net & Taxable Income Deductions
    { line: '20700', label: 'Registered pension plan (RPP) deduction', amount: summary.rppContribution, section: 'Net & Taxable Income' },
    { line: '20800', label: 'RRSP deduction', amount: rrspDeduction, section: 'Net & Taxable Income' },
    { line: '20805', label: 'FHSA deduction', amount: fhsaDeduction, section: 'Net & Taxable Income' },
    { line: '21000', label: 'Deduction for elected split-pension amount', amount: ctx.pensionSplitOut, section: 'Net & Taxable Income' },
    { line: '21200', label: 'Annual union, professional, or like dues', amount: summary.unionDues, section: 'Net & Taxable Income' },
    { line: '21400', label: 'Child care expenses', amount: round2(Math.max(0, taxpayer.childcareExpenses)), section: 'Net & Taxable Income' },
    { line: '21900', label: 'Moving expenses', amount: round2(Math.max(0, taxpayer.movingExpenses)), section: 'Net & Taxable Income' },
    { line: '22100', label: 'Carrying charges and interest expenses', amount: round2(Math.max(0, taxpayer.carryingCharges)), section: 'Net & Taxable Income' },
    { line: '22215', label: 'Deduction for CPP/QPP enhanced contributions', amount: ctx.crossProvince.totalEnhancedDeduction, section: 'Net & Taxable Income' },
    { line: '23200', label: 'Other deductions', amount: round2(Math.max(0, taxpayer.otherDeductions)), section: 'Net & Taxable Income' },
    { line: '23600', label: 'Net income', amount: netIncomeLine23600, section: 'Net & Taxable Income' },
    { line: '26000', label: 'Taxable income', amount: taxableIncomeLine26000, section: 'Net & Taxable Income' },

    // Non-Refundable Tax Credits
    { line: '30000', label: 'Basic personal amount (BPA)', amount: bpaAmountLine30000, section: 'Non-Refundable Credits' },
    { line: '30100', label: 'Age amount (65+)', amount: ageAmountLine30100, section: 'Non-Refundable Credits' },
    { line: '30300', label: 'Spouse or common-law partner amount', amount: spousalAmountLine30300, section: 'Non-Refundable Credits' },
    { line: '30800', label: 'Base CPP or QPP contributions', amount: cppQppBaseCreditLine30800, section: 'Non-Refundable Credits' },
    { line: '31200', label: 'Employment insurance (EI) premiums', amount: eiCreditLine31200, section: 'Non-Refundable Credits' },
    { line: '31205', label: 'Provincial parental insurance plan (QPIP) premiums', amount: qpipCreditLine31205, section: 'Non-Refundable Credits' },
    { line: '31260', label: 'Canada employment amount', amount: canadaEmploymentLine31260, section: 'Non-Refundable Credits' },
    { line: '31270', label: "Home buyers' amount", amount: homeBuyersLine31270, section: 'Non-Refundable Credits' },
    { line: '31400', label: 'Pension income amount', amount: pensionAmountLine31400, section: 'Non-Refundable Credits' },
    { line: '32300', label: 'Tuition amount', amount: tuitionLine32300, section: 'Non-Refundable Credits' },
    { line: '33099', label: 'Allowable medical expenses', amount: medicalAmountLine33099, section: 'Non-Refundable Credits' },
    { line: '34900', label: 'Donations and gifts tax credit', amount: donationsCreditLine34900, section: 'Non-Refundable Credits' },
    {
      line: '35000',
      label: `Total federal non-refundable tax credits (${(fed.creditRate * 100).toFixed(1)}% rate)`,
      amount: totalNonRefundableCreditsLine35000,
      section: 'Non-Refundable Credits',
    },

    // Federal Tax & Balance
    { line: 'Gross', label: 'Gross federal tax on taxable income', amount: grossFederalTax, section: 'Federal Tax & Balance' },
    { line: '40425', label: 'Federal dividend tax credit', amount: dividendTaxCreditLine40425, section: 'Federal Tax & Balance' },
    { line: '40500', label: 'Federal foreign tax credit', amount: foreignTaxCreditLine40500, section: 'Federal Tax & Balance' },
    { line: '42900', label: 'Basic federal tax', amount: basicFederalTaxLine42900, section: 'Federal Tax & Balance' },
    { line: '44000', label: 'Refundable Quebec abatement (16.5%)', amount: quebecAbatementLine44000, section: 'Federal Tax & Balance' },
    { line: '42000', label: 'Net federal tax', amount: netFederalTaxLine42000, section: 'Federal Tax & Balance' },
    { line: '42800', label: 'Provincial or territorial tax (ON428)', amount: provincialTaxLine42800, section: 'Federal Tax & Balance' },
    { line: '43500', label: 'Total payable', amount: totalPayableLine43500, section: 'Federal Tax & Balance' },
    { line: '43700', label: 'Total income tax deducted', amount: taxDeductedLine43700, section: 'Federal Tax & Balance' },
    {
      line: '43800',
      label: 'Tax transfer for residents of Quebec',
      amount: taxTransferLine43800,
      section: 'Federal Tax & Balance',
      note: taxTransferLine43800 > 0 ? 'Transferred to Revenu Québec TP-1 Line 454' : undefined,
    },
    { line: '44800', label: 'CPP or QPP overpayment (Form RC381)', amount: cppQppOverpaymentLine44800, section: 'Federal Tax & Balance' },
    { line: '45000', label: 'Employment insurance overpayment', amount: eiOverpaymentLine45000, section: 'Federal Tax & Balance' },
    { line: '48200', label: 'Total credits', amount: totalCreditsLine48200, section: 'Federal Tax & Balance' },
    { line: '48400', label: 'CRA Refund', amount: refundLine48400, section: 'Federal Tax & Balance' },
    { line: '48500', label: 'CRA Balance owing', amount: balanceOwingLine48500, section: 'Federal Tax & Balance' },
  ];

  return {
    employmentIncomeLine10100: summary.employmentIncome,
    grossedUpEligibleDividends: summary.grossedUpEligibleDividends,
    grossedUpNonEligibleDividends: summary.grossedUpNonEligibleDividends,
    taxableCapitalGainsLine12700: summary.taxableCapitalGains,
    totalIncomeLine15000,
    pensionSplitDeductionLine21000: ctx.pensionSplitOut,
    pensionSplitIncomeLine11600: ctx.pensionSplitIn,
    enhancedCppQppLine22215: ctx.crossProvince.totalEnhancedDeduction,
    netIncomeLine23600,
    taxableIncomeLine26000,
    grossFederalTax,
    bpaAmountLine30000,
    ageAmountLine30100,
    spousalAmountLine30300,
    cppQppBaseCreditLine30800,
    eiCreditLine31200,
    qpipCreditLine31205,
    canadaEmploymentLine31260,
    homeBuyersLine31270,
    pensionAmountLine31400,
    tuitionLine32300,
    medicalAmountLine33099,
    donationsCreditLine34900,
    totalNonRefundableCreditsLine35000,
    dividendTaxCreditLine40425,
    foreignTaxCreditLine40500,
    basicFederalTaxLine42900,
    quebecAbatementLine44000,
    netFederalTaxLine42000,
    provincialTaxLine42800,
    totalPayableLine43500,
    taxDeductedLine43700,
    taxTransferLine43800,
    cppQppOverpaymentLine44800,
    eiOverpaymentLine45000,
    totalCreditsLine48200,
    netBalance,
    refundLine48400,
    balanceOwingLine48500,
    lines,
  };
}
