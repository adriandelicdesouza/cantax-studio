import { extractSlipIncomeSummary } from './federal';
import { calcProgressiveTax, round2 } from './math';
import { getTaxTable } from './taxTables';
import type {
  CrossProvinceReport,
  LineItem,
  QuebecTP1Result,
  TaxYear,
  TaxpayerInput,
} from './types';

export interface QuebecNetIncomePreview {
  employmentIncomeLine101: number;
  totalIncomeLine199: number;
  workerDeductionLine201: number;
  rrspDeduction: number;
  fhsaDeduction: number;
  enhancedQppDeductionLine248: number;
  netIncomeLine275: number;
  taxableIncomeLine299: number;
  eligiblePensionAfterSplit: number;
  grossedUpEligibleDividends: number;
  grossedUpNonEligibleDividends: number;
}

export function computeQuebecNetIncome(
  taxpayer: TaxpayerInput,
  taxYear: TaxYear,
  crossProvince: CrossProvinceReport,
  pensionSplitIn: number,
  pensionSplitOut: number
): QuebecNetIncomePreview {
  const { federal: fed, quebec: qc } = getTaxTable(taxYear);
  const summary = extractSlipIncomeSummary(taxpayer, taxYear);

  // RL-1 Box J is taxable on Revenu Québec TP-1 Line 101 ONLY
  const employmentIncomeLine101 = round2(
    summary.employmentIncome + crossProvince.rl1BoxJPrivateHealthBenefit
  );

  const totalIncomeLine199 = round2(
    employmentIncomeLine101 +
      summary.pensionIncome +
      pensionSplitIn +
      summary.totalTaxableDividends +
      summary.interestAndForeignIncome +
      summary.taxableCapitalGains +
      summary.otherIncome
  );

  const workerDeductionLine201 = round2(
    Math.min(qc.workerDeductionMax, employmentIncomeLine101 * qc.workerDeductionRate)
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
  const enhancedQppDeductionLine248 = crossProvince.totalEnhancedDeduction;

  const totalDeductions = round2(
    workerDeductionLine201 +
      summary.rppContribution +
      rrspDeduction +
      fhsaDeduction +
      enhancedQppDeductionLine248 +
      pensionSplitOut +
      summary.unionDues +
      Math.max(0, taxpayer.childcareExpenses) +
      Math.max(0, taxpayer.movingExpenses) +
      Math.max(0, taxpayer.carryingCharges) +
      Math.max(0, taxpayer.otherDeductions)
  );

  const netIncomeLine275 = round2(Math.max(0, totalIncomeLine199 - totalDeductions));
  const taxableIncomeLine299 = netIncomeLine275;
  const eligiblePensionAfterSplit = round2(
    Math.max(0, summary.pensionIncome - pensionSplitOut) + pensionSplitIn
  );

  return {
    employmentIncomeLine101,
    totalIncomeLine199,
    workerDeductionLine201,
    rrspDeduction,
    fhsaDeduction,
    enhancedQppDeductionLine248,
    netIncomeLine275,
    taxableIncomeLine299,
    eligiblePensionAfterSplit,
    grossedUpEligibleDividends: summary.grossedUpEligibleDividends,
    grossedUpNonEligibleDividends: summary.grossedUpNonEligibleDividends,
  };
}

export interface QuebecCalcContext {
  taxYear: TaxYear;
  age: number;
  crossProvince: CrossProvinceReport;
  pensionSplitIn: number;
  pensionSplitOut: number;
  familyNetIncome: number;
  claimedMedicalExpenses: number;
  claimedCharitableDonations: number;
  spousalTransferInLine431: number;
}

export function calculateQuebecTP1(
  taxpayer: TaxpayerInput,
  ctx: QuebecCalcContext
): QuebecTP1Result {
  const { quebec: qc } = getTaxTable(ctx.taxYear);
  const summary = extractSlipIncomeSummary(taxpayer, ctx.taxYear);
  const preview = computeQuebecNetIncome(
    taxpayer,
    ctx.taxYear,
    ctx.crossProvince,
    ctx.pensionSplitIn,
    ctx.pensionSplitOut
  );

  const {
    employmentIncomeLine101,
    totalIncomeLine199,
    workerDeductionLine201,
    rrspDeduction,
    fhsaDeduction,
    enhancedQppDeductionLine248,
    netIncomeLine275,
    taxableIncomeLine299,
    eligiblePensionAfterSplit,
    grossedUpEligibleDividends,
    grossedUpNonEligibleDividends,
  } = preview;

  const grossQuebecTax = calcProgressiveTax(taxableIncomeLine299, qc.brackets);

  // Non-refundable credits
  const bpaCreditLine350 = round2(qc.bpa * qc.creditRate);

  // Schedule B (Age + Retirement Income Amount)
  const scheduleBBaseAmount = round2(
    (ctx.age >= 65 ? qc.ageAmountMax : 0) +
      Math.min(eligiblePensionAfterSplit, qc.pensionAmountMax)
  );
  const scheduleBClawback = round2(
    Math.max(0, ctx.familyNetIncome - qc.scheduleBThreshold) * qc.scheduleBClawbackRate
  );
  const scheduleBCredit = round2(
    Math.max(0, scheduleBBaseAmount - scheduleBClawback) * qc.creditRate
  );

  // Line 381 Medical (3% of family net income, NO fixed dollar cap)
  const medicalCreditLine381 = round2(
    Math.max(
      0,
      ctx.claimedMedicalExpenses - qc.medicalIncomeThresholdRate * ctx.familyNetIncome
    ) * qc.medicalRate
  );

  // Line 395 Donations (20% <= $200, 25.75% top bracket, 24% remainder)
  const donations = Math.max(0, ctx.claimedCharitableDonations);
  const donFirst200 = Math.min(200, donations);
  const donExcess = Math.max(0, donations - 200);
  const topBracketFloor = qc.brackets[2].upTo;
  const incomeAboveB3 = Math.max(0, taxableIncomeLine299 - topBracketFloor);
  const donAtTop = Math.min(donExcess, incomeAboveB3);
  const donAtMid = Math.max(0, donExcess - donAtTop);
  const donationCreditLine395 = round2(
    donFirst200 * qc.donationLowRate +
      donAtTop * qc.donationHighRate +
      donAtMid * qc.donationMidRate
  );

  const homeBuyersCredit = taxpayer.homeBuyersAmount ? qc.homeBuyersCredit : 0;

  const totalNonRefundableCredits = round2(
    bpaCreditLine350 +
      scheduleBCredit +
      medicalCreditLine381 +
      donationCreditLine395 +
      homeBuyersCredit
  );

  const dividendTaxCreditLine415 = round2(
    grossedUpEligibleDividends * qc.eligibleDtcRate +
      grossedUpNonEligibleDividends * qc.nonEligibleDtcRate
  );

  const unusedCreditsAvailableForSpouse = round2(
    Math.max(0, totalNonRefundableCredits - grossQuebecTax)
  );

  const spousalTransferInLine431 = round2(Math.max(0, ctx.spousalTransferInLine431));

  const taxAfterCredits = round2(
    Math.max(
      0,
      grossQuebecTax -
        totalNonRefundableCredits -
        dividendTaxCreditLine415 -
        spousalTransferInLine431
    )
  );

  const scheduleRQpipLine439 = ctx.crossProvince.scheduleRQpipPayable;
  const totalTaxPayableLine450 = round2(taxAfterCredits + scheduleRQpipLine439);

  const taxWithheldLine451 = ctx.crossProvince.rl1BoxEQuebecTaxWithheld;
  const taxTransferredLine454 = ctx.crossProvince.actualLine43800Transfer;

  const netBalance = round2(taxWithheldLine451 + taxTransferredLine454 - totalTaxPayableLine450);
  const refundLine474 = round2(Math.max(0, netBalance));
  const balanceOwingLine479 = round2(Math.max(0, -netBalance));

  const lines: LineItem[] = [
    {
      line: '101',
      label: 'Employment income (includes RL-1 Box J)',
      amount: employmentIncomeLine101,
      section: 'Total Income',
      note:
        ctx.crossProvince.rl1BoxJPrivateHealthBenefit > 0
          ? `Includes $${ctx.crossProvince.rl1BoxJPrivateHealthBenefit.toFixed(2)} RL-1 Box J private health benefit`
          : undefined,
    },
    { line: '122', label: 'Pension income (T4A Box 16)', amount: summary.pensionIncome, section: 'Total Income' },
    { line: '123', label: 'Retirement income transferred by spouse', amount: ctx.pensionSplitIn, section: 'Total Income' },
    { line: '128', label: 'Taxable amount of dividends', amount: summary.totalTaxableDividends, section: 'Total Income' },
    { line: '130', label: 'Interest and other investment income', amount: summary.interestAndForeignIncome, section: 'Total Income' },
    { line: '139', label: 'Taxable capital gains (50% inclusion)', amount: summary.taxableCapitalGains, section: 'Total Income' },
    { line: '154', label: 'Other income', amount: summary.otherIncome, section: 'Total Income' },
    { line: '199', label: 'Total income', amount: totalIncomeLine199, section: 'Total Income' },

    { line: '201', label: 'Deduction for workers (6%, capped)', amount: workerDeductionLine201, section: 'Net & Taxable Income' },
    { line: '205', label: 'Registered pension plan (RPP) deduction', amount: summary.rppContribution, section: 'Net & Taxable Income' },
    { line: '214', label: 'RRSP deduction', amount: rrspDeduction, section: 'Net & Taxable Income' },
    { line: '215', label: 'FHSA deduction', amount: fhsaDeduction, section: 'Net & Taxable Income' },
    { line: '248', label: 'Deduction for enhanced QPP/CPP contributions', amount: enhancedQppDeductionLine248, section: 'Net & Taxable Income' },
    { line: '250', label: 'Deduction for retirement income transferred to spouse', amount: ctx.pensionSplitOut, section: 'Net & Taxable Income' },
    { line: '275', label: 'Net income', amount: netIncomeLine275, section: 'Net & Taxable Income' },
    { line: '299', label: 'Taxable income', amount: taxableIncomeLine299, section: 'Net & Taxable Income' },

    { line: '401', label: 'Gross Quebec income tax', amount: grossQuebecTax, section: 'Tax & Non-Refundable Credits' },
    { line: '350', label: 'Basic personal amount credit (14%)', amount: bpaCreditLine350, section: 'Tax & Non-Refundable Credits' },
    { line: '361', label: 'Schedule B credit (Age & Retirement Income)', amount: scheduleBCredit, section: 'Tax & Non-Refundable Credits' },
    { line: '381', label: 'Medical expenses credit (20%, 3% family net income)', amount: medicalCreditLine381, section: 'Tax & Non-Refundable Credits' },
    { line: '395', label: 'Donations and gifts tax credit', amount: donationCreditLine395, section: 'Tax & Non-Refundable Credits' },
    { line: '396', label: "Quebec Home Buyers' Tax Credit", amount: homeBuyersCredit, section: 'Tax & Non-Refundable Credits' },
    { line: '399', label: 'Total non-refundable tax credits', amount: totalNonRefundableCredits, section: 'Tax & Non-Refundable Credits' },
    { line: '415', label: 'Quebec dividend tax credit', amount: dividendTaxCreditLine415, section: 'Tax & Non-Refundable Credits' },
    { line: '431', label: 'Unused non-refundable credits transferred from spouse (Schedule A)', amount: spousalTransferInLine431, section: 'Tax & Non-Refundable Credits' },

    { line: '432', label: 'Quebec income tax after credits', amount: taxAfterCredits, section: 'Contributions, Withholdings & Balance' },
    { line: '439', label: 'QPIP premium payable on outside-QC employment (Schedule R)', amount: scheduleRQpipLine439, section: 'Contributions, Withholdings & Balance' },
    { line: '450', label: 'Total Quebec tax and contributions payable', amount: totalTaxPayableLine450, section: 'Contributions, Withholdings & Balance' },
    { line: '451', label: 'Quebec income tax withheld at source (RL-1 Box E)', amount: taxWithheldLine451, section: 'Contributions, Withholdings & Balance' },
    { line: '454', label: 'Tax transferred from CRA Line 43800', amount: taxTransferredLine454, section: 'Contributions, Withholdings & Balance' },
    { line: '474', label: 'Revenu Québec Refund', amount: refundLine474, section: 'Contributions, Withholdings & Balance' },
    { line: '479', label: 'Revenu Québec Balance owing', amount: balanceOwingLine479, section: 'Contributions, Withholdings & Balance' },
  ];

  return {
    employmentIncomeLine101,
    totalIncomeLine199,
    workerDeductionLine201,
    enhancedQppDeductionLine248,
    netIncomeLine275,
    taxableIncomeLine299,
    grossQuebecTax,
    bpaCreditLine350,
    scheduleBBaseAmount,
    scheduleBClawback,
    scheduleBCredit,
    medicalCreditLine381,
    donationCreditLine395,
    homeBuyersCredit,
    totalNonRefundableCredits,
    dividendTaxCreditLine415,
    spousalTransferInLine431,
    unusedCreditsAvailableForSpouse,
    taxAfterCredits,
    scheduleRQpipLine439,
    totalTaxPayableLine450,
    taxWithheldLine451,
    taxTransferredLine454,
    netBalance,
    refundLine474,
    balanceOwingLine479,
    lines,
  };
}
